CREATE DATABASE IF NOT EXISTS ecommerce_db;
USE ecommerce_db;

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(64) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(60) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    stock INT NOT NULL DEFAULT 0,
    image_url VARCHAR(255) NOT NULL DEFAULT '',
    description VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    shipping_address VARCHAR(255) NOT NULL,
    total_amount DECIMAL(10, 2) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Placed',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10, 2) NOT NULL,
    CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT fk_items_product FOREIGN KEY (product_id) REFERENCES products(id)
);

INSERT INTO products (name, category, price, stock, image_url, description)
SELECT * FROM (
    SELECT 'Wireless Mouse' AS name, 'Accessories' AS category, 799.00 AS price, 25 AS stock, 'images/mouse.jpg' AS image_url, 'Compact 2.4GHz optical mouse with quiet clicks and ergonomic grip.' AS description
    UNION ALL SELECT 'Mechanical Keyboard', 'Accessories', 2499.00, 14, 'images/keyboard.jpg', 'Tenkeyless wired keyboard with tactile switches and detachable USB-C cable.'
    UNION ALL SELECT 'USB-C Multiport Hub', 'Accessories', 1299.00, 18, 'images/hub.jpg', 'Aluminum 5-in-1 adapter with HDMI, two USB 3.0 ports, and SD reader.'
    UNION ALL SELECT 'Padded Laptop Sleeve (15")', 'Bags', 649.00, 30, 'images/sleeve.jpg', 'Water-resistant sleeve with soft fleece lining and front charger pocket.'
    UNION ALL SELECT 'Campus Daypack', 'Bags', 1499.00, 16, 'images/backpack.jpg', '22L everyday backpack with padded 15.6-inch laptop compartment.'
    UNION ALL SELECT 'LED Study Desk Lamp', 'Study', 899.00, 20, 'images/lamp.jpg', 'Foldable desk lamp with three brightness levels and USB charging.'
    UNION ALL SELECT 'Ruled Notebook Set (Pack of 3)', 'Study', 299.00, 50, 'images/notebooks.jpg', 'A5 hardbound notebooks with 160 thick pages each.'
    UNION ALL SELECT 'Insulated Steel Bottle', 'Lifestyle', 549.00, 35, 'images/bottle.jpg', '750ml double-wall stainless steel bottle for hot and cold drinks.'
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM products LIMIT 1);
