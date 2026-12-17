const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const test = require('node:test');
const mysql = require('mysql2/promise');
const { createOrderService, OrderError } = require('../src/services/orderService');

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

test(
  'real MySQL order transactions, stock rollback, and checkout-token idempotency',
  { skip: !testDatabaseUrl },
  async () => {
    const url = new URL(testDatabaseUrl);
    const database = decodeURIComponent(url.pathname.slice(1));
    const isLoopback = ['localhost', '127.0.0.1', '::1'].includes(
      url.hostname.toLowerCase()
    );
    if (
      url.protocol !== 'mysql:' ||
      !isLoopback ||
      !/_test$/i.test(database)
    ) {
      throw new Error('TEST_DATABASE_URL must target a local MySQL database ending in _test');
    }

    if (process.env.DATABASE_URL) {
      const applicationUrl = new URL(process.env.DATABASE_URL);
      if (
        applicationUrl.hostname.toLowerCase() === url.hostname.toLowerCase() &&
        applicationUrl.port === url.port &&
        decodeURIComponent(applicationUrl.pathname.slice(1)) === database
      ) {
        throw new Error('TEST_DATABASE_URL must be separate from DATABASE_URL');
      }
    }

    const useSsl = (process.env.TEST_DB_SSL || 'false').toLowerCase() === 'true';
    const pool = mysql.createPool({
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database,
      ssl: useSsl ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
      allowPublicKeyRetrieval: !useSsl,
      connectionLimit: 2,
      waitForConnections: true,
    });
    const orders = createOrderService(() => pool);
    const tokens = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
    let productId;

    try {
      const schema = await fs.readFile(
        path.join(__dirname, '..', 'src', 'db', 'schema.sql'),
        'utf8'
      );
      for (const statement of schema.split(';').map((part) => part.trim()).filter(Boolean)) {
        await pool.query(statement);
      }

      const productName = `Order test ${crypto.randomUUID()}`;
      const [insert] = await pool.execute(
        `INSERT INTO products
          (name, description, price_cents, stock, image_url)
         VALUES (?, 'Temporary database-test product', 1234, 10, '/images/paper.svg')`,
        [productName]
      );
      productId = insert.insertId;
      const customer = {
        name: 'Database Test',
        email: 'database-test@example.test',
        phone: '+1 555-123-4567',
        address: '123 Test Street',
        city: 'Testville',
        postalCode: '90210',
      };

      const firstOrderId = await orders.placeOrder(
        { [productId]: 2 },
        customer,
        tokens[0]
      );
      const replayedOrderId = await orders.placeOrder({}, customer, tokens[0]);
      assert.equal(replayedOrderId, firstOrderId);

      const summary = await orders.getOrderById(firstOrderId);
      assert.equal(summary.items.length, 1);
      assert.equal(summary.items[0].product_name, productName);
      assert.equal(summary.items[0].quantity, 2);
      assert.equal(summary.order.total_cents, 2468);

      const [[afterFirstOrder]] = await pool.execute(
        'SELECT stock FROM products WHERE id = ?',
        [productId]
      );
      assert.equal(afterFirstOrder.stock, 8);

      const concurrentIds = await Promise.all([
        orders.placeOrder({ [productId]: 1 }, customer, tokens[1]),
        orders.placeOrder({ [productId]: 1 }, customer, tokens[1]),
      ]);
      assert.equal(concurrentIds[0], concurrentIds[1]);

      const [[afterConcurrentOrders]] = await pool.execute(
        'SELECT stock FROM products WHERE id = ?',
        [productId]
      );
      assert.equal(afterConcurrentOrders.stock, 7);

      await pool.execute('UPDATE products SET stock = 1 WHERE id = ?', [
        productId,
      ]);
      await assert.rejects(
        orders.placeOrder({ [productId]: 2 }, customer, tokens[2]),
        (error) => error instanceof OrderError && error.kind === 'stock'
      );

      const [[afterStockFailure]] = await pool.execute(
        'SELECT stock FROM products WHERE id = ?',
        [productId]
      );
      assert.equal(afterStockFailure.stock, 1);
      const [failedOrders] = await pool.execute(
        'SELECT id FROM orders WHERE checkout_token = ?',
        [tokens[2]]
      );
      assert.equal(failedOrders.length, 0);
    } finally {
      if (productId) {
        await pool.execute(
          'DELETE FROM orders WHERE checkout_token IN (?, ?, ?)',
          tokens
        );
        await pool.execute('DELETE FROM products WHERE id = ?', [productId]);
      }
      await pool.end();
    }
  }
);
