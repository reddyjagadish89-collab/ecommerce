require("dotenv").config();
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");

(async () => {
  const db = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost", port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root", password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "novacart"
  });
  const hash = await bcrypt.hash("Admin@123", 10);
  await db.execute(
    "INSERT INTO users (name,email,password_hash,role) VALUES ('NovaCart Admin','admin@novacart.com',?,'admin') ON DUPLICATE KEY UPDATE role='admin'",
    [hash]
  );
  const [count] = await db.query("SELECT COUNT(*) AS n FROM products");
  if (!count[0].n) {
    const products = [
      ["Studio Headphones","Immersive sound, soft cushions and all-day comfort.","Electronics",3499,"https://images.unsplash.com/photo-150以?auto=format&fit=crop&w=900&q=85",18,1],
      ["Everyday Backpack","A clean, durable backpack for work and weekends.","Lifestyle",1899,"https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=85",24,1],
      ["Minimal Watch","A timeless everyday watch with a refined silhouette.","Accessories",2799,"https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=900&q=85",12,1],
      ["Wireless Speaker","Rich portable audio for your desk or your next trip.","Electronics",2299,"https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=900&q=85",15,0],
      ["Ceramic Coffee Set","A thoughtful set for slower mornings and better coffee.","Home",999,"https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=900&q=85",30,0],
      ["Classic Sneakers","Versatile everyday sneakers with a comfortable fit.","Fashion",3199,"https://images.unsplash.com/photo-154 sneaker?auto=format&fit=crop&w=900&q=85",20,1]
    ];
    for (const p of products) {
      // Replace any intentionally generic demo image URL with a safe public image.
      if (p[4].includes("以") || p[4].includes("sneaker?")) p[4] = "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85";
      await db.execute("INSERT INTO products (name,description,category,price,image_url,stock,featured) VALUES (?,?,?,?,?,?,?)", p);
    }
  }
  console.log("Seed complete. Admin: admin@novacart.com / Admin@123");
  await db.end();
})().catch(e => { console.error(e); process.exit(1); });
