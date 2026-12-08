# CampusMart - E-Commerce Website

Responsive e-commerce web application built with HTML, CSS, JavaScript, and MySQL (served via a lightweight Java HTTP + JDBC backend).

## Project Structure
- `frontend/index.html` - Storefront page, product quick-view modal, cart drawer, sign-in/registration dialog, and order history
- `frontend/css/style.css` - Responsive storefront layout and styling
- `frontend/js/app.js` - Product search/filtering, quick-view modal, cart state, authentication, and order placement
- `frontend/images/` - Product photos
- `database/schema.sql` - MySQL schema (`users`, `products`, `orders`, `order_items`) and initial catalog data
- `backend/src/store/` - HTTP server and MySQL JDBC handlers (`StoreServer.java`, `DbConfig.java`, `JsonHelper.java`)

## Setup (With MySQL)
1. Load the schema into MySQL:
   ```bash
   /usr/local/mysql/bin/mysql -u root -p < database/schema.sql
   ```
2. Copy `db.properties.example` to `db.properties` and set your MySQL password.
3. Compile and run the backend from the project root:
   ```bash
   javac -d backend/out backend/src/store/*.java
   java -cp "backend/out:/Users/abhisheksingh/.m2/repository/com/mysql/mysql-connector-j/9.4.0/mysql-connector-j-9.4.0.jar" store.StoreServer
   ```
4. Open `http://localhost:8080` in your browser.

## Static Preview
You can also open `frontend/index.html` directly in a browser (it uses localStorage as a fallback when the backend is not running).
