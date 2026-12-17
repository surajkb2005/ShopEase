const crypto = require('node:crypto');
const { getPool } = require('../db/pool');

class OrderError extends Error {
  constructor(message, status, kind) {
    super(message);
    this.name = 'OrderError';
    this.status = status;
    this.kind = kind;
  }
}

function createOrderService(poolProvider = getPool) {
  async function findOrderIdByToken(token) {
    const [orders] = await poolProvider().execute(
      'SELECT id FROM orders WHERE checkout_token = ?',
      [token]
    );
    return orders[0]?.id || null;
  }

  async function placeOrder(cart, customer, token, userId = null) {
    const existingOrderId = await findOrderIdByToken(token);
    if (existingOrderId) return existingOrderId;

    const entries = Object.entries(cart);
    if (entries.length === 0) {
      throw new OrderError('Your cart is empty.', 400, 'empty');
    }

    const quantities = new Map();
    for (const [rawId, quantity] of entries) {
      const id = Number(rawId);
      if (
        !Number.isSafeInteger(id) ||
        id < 1 ||
        !Number.isSafeInteger(quantity) ||
        quantity < 1 ||
        quantity > 10
      ) {
        throw new OrderError('Your cart contains an invalid quantity.', 400, 'cart');
      }
      quantities.set(id, quantity);
    }

    const connection = await poolProvider().getConnection();
    let transactionStarted = false;
    try {
      await connection.beginTransaction();
      transactionStarted = true;
      const orderId = crypto.randomUUID();
      await connection.execute(
        `INSERT INTO orders
          (id, checkout_token, customer_name, email, phone, address, city, postal_code, user_id, total_cents)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [
          orderId,
          token,
          customer.name,
          customer.email,
          customer.phone,
          customer.address,
          customer.city,
          customer.postalCode,
          userId,
        ]
      );

      const ids = [...quantities.keys()].sort((left, right) => left - right);
      const placeholders = ids.map(() => '?').join(', ');
      const [products] = await connection.execute(
        `SELECT id, name, price_cents, stock
         FROM products
         WHERE id IN (${placeholders})
         ORDER BY id
         FOR UPDATE`,
        ids
      );
      if (products.length !== ids.length) {
        throw new OrderError(
          'A product in your cart is no longer available.',
          409,
          'stock'
        );
      }

      let totalCents = 0;
      for (const product of products) {
        const quantity = quantities.get(product.id);
        const [result] = await connection.execute(
          'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?',
          [quantity, product.id, quantity]
        );
        if (!result.affectedRows) {
          throw new OrderError(
            `Not enough stock for ${product.name}. Please review your cart.`,
            409,
            'stock'
          );
        }

        totalCents += product.price_cents * quantity;
        if (!Number.isSafeInteger(totalCents)) {
          throw new Error('Order total exceeds the supported amount');
        }

        await connection.execute(
          `INSERT INTO order_items
            (order_id, product_id, product_name, unit_price_cents, quantity)
           VALUES (?, ?, ?, ?, ?)`,
          [orderId, product.id, product.name, product.price_cents, quantity]
        );
      }

      await connection.execute(
        'UPDATE orders SET total_cents = ? WHERE id = ?',
        [totalCents, orderId]
      );
      if (userId) {
        await connection.execute(
          `UPDATE users
           SET name = ?, phone = ?, address = ?, city = ?, postal_code = ?
           WHERE id = ?`,
          [
            customer.name,
            customer.phone,
            customer.address,
            customer.city,
            customer.postalCode,
            userId,
          ]
        );
      }
      await connection.commit();
      transactionStarted = false;
      return orderId;
    } catch (error) {
      if (transactionStarted) {
        await connection.rollback();
        transactionStarted = false;
      }

      if (error.code === 'ER_DUP_ENTRY') {
        const duplicateOrderId = await findOrderIdByToken(token);
        if (duplicateOrderId) return duplicateOrderId;
      }
      throw error;
    } finally {
      connection.release();
    }
  }

  async function getOrderById(id, userId) {
    const pool = poolProvider();
    const query = `SELECT id, customer_name, email, phone, address, city, postal_code,
                          total_cents, created_at
                   FROM orders
                   WHERE id = ?${userId ? ' AND user_id = ?' : ''}`;
    const [orders] = await pool.execute(query, userId ? [id, userId] : [id]);
    if (!orders[0]) return null;

    const [items] = await pool.execute(
      `SELECT product_name, unit_price_cents, quantity
       FROM order_items
       WHERE order_id = ?
       ORDER BY id`,
      [id]
    );
    return { order: orders[0], items };
  }

  async function listOrdersForUser(userId) {
    const [orders] = await poolProvider().execute(
      `SELECT id, total_cents, created_at
       FROM orders
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 50`,
      [userId]
    );
    return orders;
  }

  return { placeOrder, getOrderById, listOrdersForUser };
}

module.exports = {
  OrderError,
  createOrderService,
  ...createOrderService(),
};
