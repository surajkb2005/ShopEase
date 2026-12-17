const { getPool } = require('../db/pool');

async function listProducts() {
  const [products] = await getPool().query(
    `SELECT id, name, description, price_cents, stock, image_url
     FROM products
     ORDER BY name`
  );
  return products;
}

async function getProductById(id) {
  const [products] = await getPool().execute(
    `SELECT id, name, description, price_cents, stock, image_url
     FROM products
     WHERE id = ?`,
    [id]
  );
  return products[0] || null;
}

module.exports = { listProducts, getProductById };
