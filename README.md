# NovaCart — Full-Stack E-Commerce Web Application

A responsive online store built with **HTML, CSS, JavaScript, Node.js, Express and MySQL**. It includes customer registration/login, role-based admin access, product management, cart, checkout, transactional order creation, and order tracking.

## Features

### Customer
- Responsive product catalogue with search, category filters and sorting
- Add to bag, quantity changes and remove item
- Registration and login with hashed passwords
- Checkout with delivery details
- View order history and order status

### Admin
- Role-protected admin dashboard
- Product create, edit and delete
- Inventory/stock visibility
- View all orders and update order status
- Summary cards for products, orders, customers and revenue

### Backend
- REST API using Express
- JWT authentication and role authorization
- MySQL relational database with foreign keys
- Server-side price and stock validation
- Transactional checkout (order + order items + stock update)

## Requirements
- Node.js 18+
- MySQL 8+
- npm

## Setup (Windows)

1. Install Node.js and MySQL Server. Start the MySQL service.
2. Open this project folder in VS Code.
3. Open the terminal and install dependencies:

   ```bash
   npm install
   ```

4. Create the database and tables. In MySQL Workbench, open `database/schema.sql` and execute it. Or run:

   ```bash
   mysql -u root -p < database/schema.sql
   ```

5. Copy `.env.example` to `.env` and enter your MySQL password. Set a unique JWT secret.

   ```env
   PORT=5000
   JWT_SECRET=use_a_long_random_secret_here
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_NAME=novacart
   ```

6. Add the demo admin and sample products:

   ```bash
   npm run seed
   ```

7. Start the app:

   ```bash
   npm start
   ```

8. Open **http://localhost:5000**.

## Demo admin login

- Email: `admin@novacart.com`
- Password: `Admin@123`

Change the demo admin password before using this project beyond a local demonstration. Normal registrations always receive the `user` role; the role cannot be selected in the registration form.

## API overview

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create customer account |
| POST | `/api/auth/login` | Public | Login |
| GET | `/api/products` | Public | List/search/filter products |
| GET | `/api/products/:id` | Public | Product detail |
| POST | `/api/products` | Admin | Create product |
| PUT | `/api/products/:id` | Admin | Update product |
| DELETE | `/api/products/:id` | Admin | Delete product |
| POST | `/api/orders` | User | Place order |
| GET | `/api/orders/my` | User | Customer order history |
| GET | `/api/orders` | Admin | All orders |
| PATCH | `/api/orders/:id/status` | Admin | Update order status |
| GET | `/api/admin/summary` | Admin | Dashboard totals |

Protected endpoints require:

`Authorization: Bearer <JWT_TOKEN>`

## Database design

- **users**: customer/admin identity and hashed password
- **products**: catalogue, category, price, image and stock
- **orders**: customer, total, delivery information and status
- **order_items**: snapshot of purchased product name, price and quantity

Relationships:
- One user can place many orders.
- One order can contain many order items.
- Each order item references a product.

## Project structure

```text
novacart-ecommerce/
├── database/
│   └── schema.sql
├── public/
│   ├── app.js
│   ├── index.html
│   └── styles.css
├── src/
│   ├── middleware/
│   │   └── auth.js
│   └── routes.js
├── .env.example
├── .gitignore
├── package.json
├── seed.js
├── server.js
└── README.md
```

## Test checklist

1. Register a customer account.
2. Sign in and browse products.
3. Add products to bag, update quantities and remove items.
4. Complete checkout and verify order appears under My orders.
5. Sign in as admin and add/edit a product.
6. Update an order status and verify it in the customer's order history.
7. Try opening `/admin` as a normal customer; the UI and API should deny admin operations.

## Notes / production hardening

This is a complete local-development coursework project, not a production commerce platform. Before public deployment, add HTTPS, rate limiting, input validation library, CSRF strategy if using cookies, secure secret management, payment-provider integration, email notifications, audit logging, image upload storage, and more comprehensive automated tests. Product image URLs use public Unsplash images and require internet access to display.
