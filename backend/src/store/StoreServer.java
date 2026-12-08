package store;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.MessageDigest;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.Map;

public class StoreServer {
    private static final Path FRONTEND_ROOT = Paths.get("frontend").toAbsolutePath().normalize();
    private final DbConfig db;

    public StoreServer(DbConfig db) {
        this.db = db;
    }

    public static void main(String[] args) throws IOException {
        DbConfig config = new DbConfig();
        StoreServer app = new StoreServer(config);
        app.start();
    }

    public void start() throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress(db.getPort()), 0);
        server.createContext("/api/products", this::handleProducts);
        server.createContext("/api/register", this::handleRegister);
        server.createContext("/api/login", this::handleLogin);
        server.createContext("/api/orders", this::handleOrders);
        server.createContext("/", this::handleStatic);
        server.setExecutor(null);
        server.start();
        System.out.println("CampusMart server running at http://localhost:" + db.getPort());
    }

    private void handleProducts(HttpExchange ex) throws IOException {
        if (!"GET".equalsIgnoreCase(ex.getRequestMethod())) {
            sendJson(ex, 405, "{\"error\":\"Method not allowed\"}");
            return;
        }
        String sql = "SELECT id, name, category, price, stock, image_url, description FROM products ORDER BY id";
        try (Connection conn = db.openConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {

            StringBuilder sb = new StringBuilder("[");
            boolean first = true;
            while (rs.next()) {
                if (!first) sb.append(",");
                first = false;
                sb.append("{")
                        .append("\"id\":").append(rs.getInt("id")).append(",")
                        .append("\"name\":\"").append(JsonHelper.escape(rs.getString("name"))).append("\",")
                        .append("\"category\":\"").append(JsonHelper.escape(rs.getString("category"))).append("\",")
                        .append("\"price\":").append(rs.getBigDecimal("price")).append(",")
                        .append("\"stock\":").append(rs.getInt("stock")).append(",")
                        .append("\"imageUrl\":\"").append(JsonHelper.escape(rs.getString("image_url"))).append("\",")
                        .append("\"description\":\"").append(JsonHelper.escape(rs.getString("description"))).append("\"")
                        .append("}");
            }
            sb.append("]");
            sendJson(ex, 200, sb.toString());
        } catch (SQLException e) {
            sendJson(ex, 500, "{\"error\":\"" + JsonHelper.escape(e.getMessage()) + "\"}");
        }
    }

    private void handleRegister(HttpExchange ex) throws IOException {
        if (!"POST".equalsIgnoreCase(ex.getRequestMethod())) {
            sendJson(ex, 405, "{\"error\":\"Method not allowed\"}");
            return;
        }
        Map<String, String> body = JsonHelper.parseFlatObject(readBody(ex));
        String fullName = body.getOrDefault("fullName", "").trim();
        String email = body.getOrDefault("email", "").trim().toLowerCase();
        String password = body.getOrDefault("password", "");

        if (fullName.length() < 2 || email.isEmpty() || password.length() < 6) {
            sendJson(ex, 400, "{\"error\":\"Provide full name, email, and a password of at least 6 characters.\"}");
            return;
        }

        String checkSql = "SELECT id FROM users WHERE email = ?";
        String insertSql = "INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)";
        try (Connection conn = db.openConnection()) {
            try (PreparedStatement check = conn.prepareStatement(checkSql)) {
                check.setString(1, email);
                try (ResultSet rs = check.executeQuery()) {
                    if (rs.next()) {
                        sendJson(ex, 409, "{\"error\":\"An account with this email already exists.\"}");
                        return;
                    }
                }
            }

            try (PreparedStatement ins = conn.prepareStatement(insertSql, Statement.RETURN_GENERATED_KEYS)) {
                ins.setString(1, fullName);
                ins.setString(2, email);
                ins.setString(3, sha256(password));
                ins.executeUpdate();
                try (ResultSet keys = ins.getGeneratedKeys()) {
                    keys.next();
                    int userId = keys.getInt(1);
                    String json = "{\"id\":" + userId
                            + ",\"fullName\":\"" + JsonHelper.escape(fullName)
                            + "\",\"email\":\"" + JsonHelper.escape(email) + "\"}";
                    sendJson(ex, 201, json);
                }
            }
        } catch (SQLException e) {
            sendJson(ex, 500, "{\"error\":\"" + JsonHelper.escape(e.getMessage()) + "\"}");
        }
    }

    private void handleLogin(HttpExchange ex) throws IOException {
        if (!"POST".equalsIgnoreCase(ex.getRequestMethod())) {
            sendJson(ex, 405, "{\"error\":\"Method not allowed\"}");
            return;
        }
        Map<String, String> body = JsonHelper.parseFlatObject(readBody(ex));
        String email = body.getOrDefault("email", "").trim().toLowerCase();
        String password = body.getOrDefault("password", "");

        String sql = "SELECT id, full_name, email, password_hash FROM users WHERE email = ?";
        try (Connection conn = db.openConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, email);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next() || !rs.getString("password_hash").equals(sha256(password))) {
                    sendJson(ex, 401, "{\"error\":\"Invalid email or password.\"}");
                    return;
                }
                String json = "{\"id\":" + rs.getInt("id")
                        + ",\"fullName\":\"" + JsonHelper.escape(rs.getString("full_name"))
                        + "\",\"email\":\"" + JsonHelper.escape(rs.getString("email")) + "\"}";
                sendJson(ex, 200, json);
            }
        } catch (SQLException e) {
            sendJson(ex, 500, "{\"error\":\"" + JsonHelper.escape(e.getMessage()) + "\"}");
        }
    }

    private void handleOrders(HttpExchange ex) throws IOException {
        String method = ex.getRequestMethod();
        if ("GET".equalsIgnoreCase(method)) {
            listOrders(ex);
        } else if ("POST".equalsIgnoreCase(method)) {
            createOrder(ex);
        } else {
            sendJson(ex, 405, "{\"error\":\"Method not allowed\"}");
        }
    }

    private void listOrders(HttpExchange ex) throws IOException {
        String query = ex.getRequestURI().getQuery();
        int userId = parseUserIdParam(query);
        if (userId <= 0) {
            sendJson(ex, 400, "{\"error\":\"Missing userId\"}");
            return;
        }

        String ordersSql = "SELECT id, shipping_address, total_amount, status, created_at FROM orders WHERE user_id = ? ORDER BY id DESC";
        String itemsSql = "SELECT p.name, p.image_url, oi.quantity, oi.unit_price FROM order_items oi JOIN products p ON p.id = oi.product_id WHERE oi.order_id = ?";

        try (Connection conn = db.openConnection();
             PreparedStatement ps = conn.prepareStatement(ordersSql)) {
            ps.setInt(1, userId);
            try (ResultSet rs = ps.executeQuery()) {
                StringBuilder sb = new StringBuilder("[");
                boolean firstOrder = true;
                while (rs.next()) {
                    if (!firstOrder) sb.append(",");
                    firstOrder = false;
                    int orderId = rs.getInt("id");

                    sb.append("{")
                            .append("\"id\":").append(orderId).append(",")
                            .append("\"shippingAddress\":\"").append(JsonHelper.escape(rs.getString("shipping_address"))).append("\",")
                            .append("\"totalAmount\":").append(rs.getBigDecimal("total_amount")).append(",")
                            .append("\"status\":\"").append(JsonHelper.escape(rs.getString("status"))).append("\",")
                            .append("\"createdAt\":\"").append(JsonHelper.escape(rs.getString("created_at"))).append("\",")
                            .append("\"items\":[");

                    try (PreparedStatement ips = conn.prepareStatement(itemsSql)) {
                        ips.setInt(1, orderId);
                        try (ResultSet irs = ips.executeQuery()) {
                            boolean firstItem = true;
                            while (irs.next()) {
                                if (!firstItem) sb.append(",");
                                firstItem = false;
                                sb.append("{")
                                        .append("\"name\":\"").append(JsonHelper.escape(irs.getString("name"))).append("\",")
                                        .append("\"imageUrl\":\"").append(JsonHelper.escape(irs.getString("image_url"))).append("\",")
                                        .append("\"quantity\":").append(irs.getInt("quantity")).append(",")
                                        .append("\"unitPrice\":").append(irs.getBigDecimal("unit_price"))
                                        .append("}");
                            }
                        }
                    }
                    sb.append("]}");
                }
                sb.append("]");
                sendJson(ex, 200, sb.toString());
            }
        } catch (SQLException e) {
            sendJson(ex, 500, "{\"error\":\"" + JsonHelper.escape(e.getMessage()) + "\"}");
        }
    }

    private void createOrder(HttpExchange ex) throws IOException {
        Map<String, String> body = JsonHelper.parseFlatObject(readBody(ex));
        int userId = parseIntSafe(body.get("userId"), -1);
        String address = body.getOrDefault("shippingAddress", "").trim();
        List<Map<String, String>> items = JsonHelper.parseObjectArray(body.get("items"));

        if (userId <= 0 || address.length() < 5 || items.isEmpty()) {
            sendJson(ex, 400, "{\"error\":\"Invalid order request.\"}");
            return;
        }

        try (Connection conn = db.openConnection()) {
            conn.setAutoCommit(false);
            try {
                double total = 0.0;
                String priceSql = "SELECT price, stock FROM products WHERE id = ? FOR UPDATE";
                String stockSql = "UPDATE products SET stock = stock - ? WHERE id = ?";

                for (Map<String, String> item : items) {
                    int productId = parseIntSafe(item.get("productId"), -1);
                    int qty = parseIntSafe(item.get("quantity"), 0);
                    if (productId <= 0 || qty <= 0) {
                        conn.rollback();
                        sendJson(ex, 400, "{\"error\":\"Invalid item quantity.\"}");
                        return;
                    }
                    try (PreparedStatement ps = conn.prepareStatement(priceSql)) {
                        ps.setInt(1, productId);
                        try (ResultSet rs = ps.executeQuery()) {
                            if (!rs.next()) {
                                conn.rollback();
                                sendJson(ex, 400, "{\"error\":\"Product not found.\"}");
                                return;
                            }
                            int stock = rs.getInt("stock");
                            if (stock < qty) {
                                conn.rollback();
                                sendJson(ex, 409, "{\"error\":\"Insufficient stock for product ID " + productId + ".\"}");
                                return;
                            }
                            double price = rs.getDouble("price");
                            item.put("unitPrice", String.valueOf(price));
                            total += price * qty;
                        }
                    }
                }

                String orderSql = "INSERT INTO orders (user_id, shipping_address, total_amount) VALUES (?, ?, ?)";
                int orderId;
                try (PreparedStatement ops = conn.prepareStatement(orderSql, Statement.RETURN_GENERATED_KEYS)) {
                    ops.setInt(1, userId);
                    ops.setString(2, address);
                    ops.setDouble(3, total);
                    ops.executeUpdate();
                    try (ResultSet keys = ops.getGeneratedKeys()) {
                        keys.next();
                        orderId = keys.getInt(1);
                    }
                }

                String itemSql = "INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)";
                for (Map<String, String> item : items) {
                    int productId = Integer.parseInt(item.get("productId"));
                    int qty = Integer.parseInt(item.get("quantity"));
                    double unitPrice = Double.parseDouble(item.get("unitPrice"));

                    try (PreparedStatement ips = conn.prepareStatement(itemSql)) {
                        ips.setInt(1, orderId);
                        ips.setInt(2, productId);
                        ips.setInt(3, qty);
                        ips.setDouble(4, unitPrice);
                        ips.executeUpdate();
                    }
                    try (PreparedStatement sps = conn.prepareStatement(stockSql)) {
                        sps.setInt(1, qty);
                        sps.setInt(2, productId);
                        sps.executeUpdate();
                    }
                }

                conn.commit();
                sendJson(ex, 201, "{\"orderId\":" + orderId + ",\"totalAmount\":" + total + "}");
            } catch (SQLException inner) {
                conn.rollback();
                throw inner;
            }
        } catch (SQLException e) {
            sendJson(ex, 500, "{\"error\":\"" + JsonHelper.escape(e.getMessage()) + "\"}");
        }
    }

    private void handleStatic(HttpExchange ex) throws IOException {
        String rawPath = ex.getRequestURI().getPath();
        if (rawPath == null || rawPath.equals("/")) {
            rawPath = "/index.html";
        }
        Path target = FRONTEND_ROOT.resolve(rawPath.substring(1)).normalize();
        if (!target.startsWith(FRONTEND_ROOT) || !Files.exists(target) || Files.isDirectory(target)) {
            byte[] notFound = "Not found".getBytes(StandardCharsets.UTF_8);
            ex.sendResponseHeaders(404, notFound.length);
            try (OutputStream os = ex.getResponseBody()) {
                os.write(notFound);
            }
            return;
        }

        String contentType = guessContentType(target.toString());
        byte[] bytes = Files.readAllBytes(target);
        ex.getResponseHeaders().set("Content-Type", contentType);
        ex.sendResponseHeaders(200, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    private String guessContentType(String path) {
        String lower = path.toLowerCase();
        if (lower.endsWith(".html")) return "text/html; charset=utf-8";
        if (lower.endsWith(".css")) return "text/css; charset=utf-8";
        if (lower.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    private void sendJson(HttpExchange ex, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    private String readBody(HttpExchange ex) throws IOException {
        try (InputStream in = ex.getRequestBody()) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    private int parseUserIdParam(String query) {
        if (query == null) return -1;
        for (String pair : query.split("&")) {
            String[] kv = pair.split("=");
            if (kv.length == 2 && "userId".equals(kv[0])) {
                return parseIntSafe(kv[1], -1);
            }
        }
        return -1;
    }

    private int parseIntSafe(String val, int fallback) {
        if (val == null) return fallback;
        try {
            return Integer.parseInt(val.trim());
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private String sha256(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (byte b : digest) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }
}
