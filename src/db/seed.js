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
  {
    name: 'Wireless Earbuds',
    description:
      'Lightweight wireless earbuds with a pocket-sized charging case for commutes and calls.',
    priceCents: 5999,
    stock: 28,
    imageUrl: '/images/audio.svg',
  },
  {
    name: 'USB-C Desktop Microphone',
    description:
      'A plug-and-play desktop microphone for clearer calls, classes, and recordings.',
    priceCents: 6499,
    stock: 11,
    imageUrl: '/images/audio.svg',
  },
  {
    name: 'Noise-Isolating Earphones',
    description:
      'Comfort-fit wired earphones with an in-line microphone and easy-to-pack cable.',
    priceCents: 1999,
    stock: 34,
    imageUrl: '/images/audio.svg',
  },
  {
    name: 'Wireless Mouse',
    description:
      'A smooth, quiet wireless mouse with a comfortable shape for all-day use.',
    priceCents: 2799,
    stock: 26,
    imageUrl: '/images/desk.svg',
  },
  {
    name: 'Laptop Stand',
    description:
      'A sturdy angled stand that lifts your laptop for a more comfortable desk setup.',
    priceCents: 4299,
    stock: 16,
    imageUrl: '/images/desk.svg',
  },
  {
    name: 'Desk Mat',
    description:
      'A soft, easy-clean desk mat that gives your keyboard and mouse a tidy home.',
    priceCents: 2299,
    stock: 19,
    imageUrl: '/images/desk.svg',
  },
  {
    name: 'Reusable Cable Ties',
    description:
      'A set of reusable cable ties to keep chargers and desk cables neatly together.',
    priceCents: 699,
    stock: 60,
    imageUrl: '/images/desk.svg',
  },
  {
    name: 'Compact Travel Umbrella',
    description:
      'A lightweight fold-away umbrella that fits neatly into a backpack or tote.',
    priceCents: 1899,
    stock: 22,
    imageUrl: '/images/carry.svg',
  },
  {
    name: 'Canvas Tote Bag',
    description:
      'A roomy everyday tote for groceries, books, and everything in between.',
    priceCents: 1599,
    stock: 25,
    imageUrl: '/images/carry.svg',
  },
  {
    name: 'Travel Organizer Pouch',
    description:
      'A zip-up pouch for keeping small accessories and travel essentials in one place.',
    priceCents: 1299,
    stock: 31,
    imageUrl: '/images/carry.svg',
  },
  {
    name: 'Weekly Planner',
    description:
      'An undated weekly planner with plenty of space for plans, notes, and priorities.',
    priceCents: 1299,
    stock: 40,
    imageUrl: '/images/paper.svg',
  },
  {
    name: 'Hardcover Journal',
    description:
      'A cloth-bound journal with smooth pages for notes, sketches, and daily reflections.',
    priceCents: 1799,
    stock: 27,
    imageUrl: '/images/paper.svg',
  },
  {
    name: 'Set of Fine-Liner Pens',
    description:
      'A set of smooth-writing fine-liner pens for lists, journaling, and creative notes.',
    priceCents: 1099,
    stock: 45,
    imageUrl: '/images/paper.svg',
  },
  {
    name: 'Stoneware Snack Bowl',
    description:
      'A versatile stoneware bowl for breakfast, snacks, or a relaxed cup of tea.',
    priceCents: 2199,
    stock: 14,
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
