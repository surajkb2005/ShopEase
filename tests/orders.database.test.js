const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const test = require('node:test');
const mysql = require('mysql2/promise');
const { ensureOrderUserReference } = require('../src/db/migrations');
const { createOrderService, OrderError } = require('../src/services/orderService');
const { createUserService } = require('../src/services/userService');

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

test(
  'real MySQL orders, account ownership, rollback, and checkout-token idempotency',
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
    const users = createUserService(() => pool);
    const tokens = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
    let productId;
    let userId;

    try {
      const schema = await fs.readFile(
        path.join(__dirname, '..', 'src', 'db', 'schema.sql'),
        'utf8'
      );
      for (const statement of schema.split(';').map((part) => part.trim()).filter(Boolean)) {
        await pool.query(statement);
      }
      await ensureOrderUserReference(pool);

      const user = await users.createUser(
        {
          name: 'Account Test',
          email: `account-${crypto.randomUUID()}@example.test`,
          phone: '+1 555-123-4567',
          address: '123 Test Street',
          city: 'Testville',
          postalCode: '90210',
        },
        'database-test-password-123'
      );
      userId = user.id;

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
        tokens[0],
        userId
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
        orders.placeOrder({ [productId]: 1 }, customer, tokens[1], userId),
        orders.placeOrder({ [productId]: 1 }, customer, tokens[1], userId),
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
        orders.placeOrder({ [productId]: 2 }, customer, tokens[2], userId),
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

      const history = await orders.listOrdersForUser(userId);
      assert.deepEqual(history.map((order) => order.id).sort(), [
        concurrentIds[0],
        firstOrderId,
      ].sort());
      assert.equal(await orders.getOrderById(firstOrderId, crypto.randomUUID()), null);
      const savedProfile = await users.getProfile(userId);
      assert.equal(savedProfile.name, customer.name);
    } finally {
      if (productId) {
        await pool.execute(
          'DELETE FROM orders WHERE checkout_token IN (?, ?, ?)',
          tokens
        );
        await pool.execute('DELETE FROM products WHERE id = ?', [productId]);
      }
      if (userId) {
        await pool.execute('DELETE FROM users WHERE id = ?', [userId]);
      }
      await pool.end();
    }
  }
);
