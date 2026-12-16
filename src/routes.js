const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { authenticate, adminOnly } = require("./middleware/auth");

const router = express.Router();
const secret = () => process.env.JWT_SECRET || "development_only_secret";
const db = req => req.app.locals.db;

router.post("/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name?.trim() || !email?.trim() || !password || password.length < 6)
      return res.status(400).json({ message: "Enter your name, email and a password of at least 6 characters." });
    const [existing] = await db(req).execute("SELECT id FROM users WHERE email = ?", [email.toLowerCase()]);
    if (existing.length) return res.status(409).json({ message: "An account with this email already exists." });
    const hash = await bcrypt.hash(password, 10);
    const [result] = await db(req).execute(
      "INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,'user')",
      [name.trim(), email.toLowerCase(), hash]
    );
    const user = { id: result.insertId, name: name.trim(), email: email.toLowerCase(), role: "user" };
    const token = jwt.sign(user, secret(), { expiresIn: "7d" });
    res.status(201).json({ token, user });
  } catch (e) { res.status(500).json({ message: "Could not create account.", detail: e.message }); }
});

router.post("/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const [rows] = await db(req).execute("SELECT * FROM users WHERE email = ?", [(email || "").toLowerCase()]);
    if (!rows.length || !(await bcrypt.compare(password || "", rows[0].password_hash)))
      return res.status(401).json({ message: "Incorrect email or password." });
    const u = rows[0];
    const user = { id: u.id, name: u.name, email: u.email, role: u.role };
    const token = jwt.sign(user, secret(), { expiresIn: "7d" });
    res.json({ token, user });
  } catch (e) { res.status(500).json({ message: "Login failed.", detail: e.message }); }
});

router.get("/products", async (req, res) => {
  try {
    const { q = "", category = "All", sort = "featured" } = req.query;
    let sql = "SELECT * FROM products WHERE (name LIKE ? OR description LIKE ?)";
    const params = [`%${q}%`, `%${q}%`];
    if (category !== "All") { sql += " AND category = ?"; params.push(category); }
    const order = { featured: "featured DESC, created_at DESC", price_low: "price ASC", price_high: "price DESC", newest: "created_at DESC" }[sort] || "featured DESC";
    sql += ` ORDER BY ${order}`;
    const [rows] = await db(req).execute(sql, params);
    res.json(rows);
  } catch (e) { res.status(500).json({ message: "Unable to load products.", detail: e.message }); }
});

router.get("/products/:id", async (req, res) => {
  const [rows] = await db(req).execute("SELECT * FROM products WHERE id = ?", [req.params.id]);
  if (!rows.length) return res.status(404).json({ message: "Product not found." });
  res.json(rows[0]);
});

router.post("/products", authenticate, adminOnly, async (req, res) => {
  try {
    const { name, description = "", category = "General", price, image_url = "", stock = 0, featured = false } = req.body;
    if (!name || !Number.isFinite(Number(price)) || Number(price) < 0 || Number(stock) < 0)
      return res.status(400).json({ message: "Product name, valid price and stock are required." });
    const [r] = await db(req).execute(
      "INSERT INTO products (name,description,category,price,image_url,stock,featured) VALUES (?,?,?,?,?,?,?)",
      [name, description, category, Number(price), image_url, Number(stock), !!featured]
    );
    res.status(201).json({ id: r.insertId, message: "Product created." });
  } catch (e) { res.status(500).json({ message: "Could not create product.", detail: e.message }); }
});

router.put("/products/:id", authenticate, adminOnly, async (req, res) => {
  try {
    const { name, description = "", category = "General", price, image_url = "", stock = 0, featured = false } = req.body;
    await db(req).execute(
      "UPDATE products SET name=?,description=?,category=?,price=?,image_url=?,stock=?,featured=? WHERE id=?",
      [name, description, category, Number(price), image_url, Number(stock), !!featured, req.params.id]
    );
    res.json({ message: "Product updated." });
  } catch (e) { res.status(500).json({ message: "Could not update product.", detail: e.message }); }
});

router.delete("/products/:id", authenticate, adminOnly, async (req, res) => {
  try {
    await db(req).execute("DELETE FROM products WHERE id = ?", [req.params.id]);
    res.json({ message: "Product deleted." });
  } catch (e) { res.status(409).json({ message: "This product may already belong to an order, so it cannot be deleted.", detail: e.message }); }
});

router.post("/orders", authenticate, async (req, res) => {
  const { items, shipping_name, shipping_address, shipping_phone } = req.body;
  if (!Array.isArray(items) || !items.length || !shipping_name || !shipping_address || !shipping_phone)
    return res.status(400).json({ message: "Cart and all delivery details are required." });
  const conn = await db(req).getConnection();
  try {
    await conn.beginTransaction();
    let total = 0, verified = [];
    for (const item of items) {
      const qty = Math.max(1, Math.floor(Number(item.quantity)));
      const [rows] = await conn.execute("SELECT id,name,price,stock FROM products WHERE id=? FOR UPDATE", [item.product_id]);
      if (!rows.length || rows[0].stock < qty) throw new Error(`Insufficient stock for ${rows[0]?.name || "a product"}.`);
      const p = rows[0]; total += p.price * qty; verified.push({ ...p, quantity: qty });
    }
    const [order] = await conn.execute(
      "INSERT INTO orders (user_id,total,shipping_name,shipping_address,shipping_phone) VALUES (?,?,?,?,?)",
      [req.user.id, total, shipping_name, shipping_address, shipping_phone]
    );
    for (const p of verified) {
      await conn.execute("INSERT INTO order_items (order_id,product_id,product_name,price,quantity) VALUES (?,?,?,?,?)",
        [order.insertId, p.id, p.name, p.price, p.quantity]);
      await conn.execute("UPDATE products SET stock=stock-? WHERE id=?", [p.quantity, p.id]);
    }
    await conn.commit();
    res.status(201).json({ order_id: order.insertId, total, message: "Order placed successfully." });
  } catch (e) {
    await conn.rollback();
    res.status(400).json({ message: e.message || "Could not place order." });
  } finally { conn.release(); }
});

router.get("/orders/my", authenticate, async (req, res) => {
  const [orders] = await db(req).execute("SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC", [req.user.id]);
  for (const o of orders) {
    const [items] = await db(req).execute("SELECT product_name,price,quantity FROM order_items WHERE order_id=?", [o.id]);
    o.items = items;
  }
  res.json(orders);
});

router.get("/orders", authenticate, adminOnly, async (req, res) => {
  const [orders] = await db(req).execute(
    "SELECT o.*,u.name AS customer_name,u.email AS customer_email FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.created_at DESC"
  );
  for (const o of orders) {
    const [items] = await db(req).execute("SELECT product_name,price,quantity FROM order_items WHERE order_id=?", [o.id]);
    o.items = items;
  }
  res.json(orders);
});

router.patch("/orders/:id/status", authenticate, adminOnly, async (req, res) => {
  const allowed = ["Placed","Processing","Shipped","Delivered","Cancelled"];
  if (!allowed.includes(req.body.status)) return res.status(400).json({ message: "Invalid order status." });
  const [r] = await db(req).execute("UPDATE orders SET status=? WHERE id=?", [req.body.status, req.params.id]);
  if (!r.affectedRows) return res.status(404).json({ message: "Order not found." });
  res.json({ message: "Order status updated." });
});

router.get("/admin/summary", authenticate, adminOnly, async (req, res) => {
  const [[products]] = await db(req).query("SELECT COUNT(*) AS count FROM products");
  const [[orders]] = await db(req).query("SELECT COUNT(*) AS count FROM orders");
  const [[customers]] = await db(req).query("SELECT COUNT(*) AS count FROM users WHERE role='user'");
  const [[revenue]] = await db(req).query("SELECT COALESCE(SUM(total),0) AS total FROM orders WHERE status <> 'Cancelled'");
  res.json({ products: products.count, orders: orders.count, customers: customers.count, revenue: revenue.total });
});

module.exports = router;
