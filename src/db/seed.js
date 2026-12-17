const fs = require('node:fs/promises');
const path = require('node:path');
const { closePool, getPool } = require('./pool');
const { ensureOrderUserReference } = require('./migrations');

const products = [
  {
    name: 'Wireless Headphones',
    description:
      'Comfortable over-ear headphones with clear sound and a long-lasting battery.',
    priceCents: 7999,
    stock: 24,
    imageUrl: '/images/audio.svg',
  },
  {
    name: 'Portable Bluetooth Speaker',
    description:
      'A compact speaker for room-filling sound at home or on the go.',
    priceCents: 4999,
    stock: 18,
    imageUrl: '/images/audio.svg',
  },
  {
    name: 'Mechanical Keyboard',
    description:
      'A sturdy, compact keyboard with tactile keys for work and play.',
    priceCents: 8999,
    stock: 12,
    imageUrl: '/images/desk.svg',
  },
  {
    name: 'Everyday Backpack',
    description:
      'A lightweight everyday bag with room for a laptop and daily essentials.',
    priceCents: 5499,
    stock: 15,
    imageUrl: '/images/carry.svg',
  },
  {
    name: 'Adjustable Desk Lamp',
    description:
      'A simple adjustable lamp that gives your desk a warm, focused light.',
    priceCents: 3499,
    stock: 20,
    imageUrl: '/images/desk.svg',
  },
  {
    name: 'Insulated Water Bottle',
    description:
      'A reusable stainless-steel bottle for keeping drinks close throughout the day.',
    priceCents: 2499,
    stock: 30,
    imageUrl: '/images/carry.svg',
  },
  {
    name: 'Ceramic Coffee Mug',
    description:
      'A durable ceramic mug with a comfortable handle for your favourite hot drink.',
    priceCents: 1499,
    stock: 36,
    imageUrl: '/images/paper.svg',
  },
  {
    name: 'Pocket Notebook',
    description:
      'A small ruled notebook for quick notes, lists, and everyday ideas.',
    priceCents: 899,
    stock: 50,
    imageUrl: '/images/paper.svg',
  },
];

async function seed() {
  const pool = getPool();
  const schema = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');

  for (const statement of schema.split(';').map((part) => part.trim()).filter(Boolean)) {
    await pool.query(statement);
  }
  await ensureOrderUserReference(pool);
  for (const product of products) {
    await pool.execute(
      `INSERT INTO products (name, description, price_cents, stock, image_url)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name = name`,
      [
        product.name,
        product.description,
        product.priceCents,
        product.stock,
        product.imageUrl,
      ]
    );
  }

  const [rows] = await pool.query('SELECT COUNT(*) AS count FROM products');
  console.log(`Database setup complete. ${rows[0].count} products are available.`);
}

seed()
  .catch((error) => {
    console.error('Database setup failed:', error.message);
    process.exitCode = 1;
  })
  .finally(closePool);
