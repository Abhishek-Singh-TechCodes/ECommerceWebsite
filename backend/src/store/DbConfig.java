package store;

import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.Properties;

public class DbConfig {
    private final String url;
    private final String user;
    private final String password;
    private final int port;

    public DbConfig() {
        Properties props = new Properties();
        try (InputStream in = new FileInputStream("db.properties")) {
            props.load(in);
        } catch (IOException ignored) {
            // Fall back to environment variables or defaults if db.properties is absent.
        }

        this.url = pick(System.getenv("DB_URL"), props.getProperty("db.url"), "jdbc:mysql://localhost:3306/ecommerce_db");
        this.user = pick(System.getenv("DB_USER"), props.getProperty("db.user"), "root");
        this.password = pick(System.getenv("DB_PASSWORD"), props.getProperty("db.password"), "");
        String portStr = pick(System.getenv("SERVER_PORT"), props.getProperty("server.port"), "8080");
        this.port = Integer.parseInt(portStr);
    }

    public Connection openConnection() throws SQLException {
        return DriverManager.getConnection(url, user, password);
    }

    public int getPort() {
        return port;
    }

    private static String pick(String envVal, String propVal, String fallback) {
        if (envVal != null && !envVal.isBlank()) {
            return envVal.trim();
        }
        if (propVal != null && !propVal.isBlank()) {
            return propVal.trim();
        }
        return fallback;
    }
}
