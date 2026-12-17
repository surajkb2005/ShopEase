async function ensureOrderUserReference(pool) {
  const [columns] = await pool.query("SHOW COLUMNS FROM orders LIKE 'user_id'");
  if (columns.length === 0) {
    await pool.query(
      'ALTER TABLE orders ADD COLUMN user_id CHAR(36) NULL AFTER postal_code'
    );
  }

  const [indexes] = await pool.query(
    "SHOW INDEX FROM orders WHERE Key_name = 'idx_orders_user_id'"
  );
  if (indexes.length === 0) {
    await pool.query('ALTER TABLE orders ADD INDEX idx_orders_user_id (user_id)');
  }

  const [foreignKeys] = await pool.query(
    `SELECT CONSTRAINT_NAME
     FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'orders'
       AND COLUMN_NAME = 'user_id'
       AND REFERENCED_TABLE_NAME = 'users'`
  );
  if (foreignKeys.length === 0) {
    await pool.query(
      `ALTER TABLE orders
       ADD CONSTRAINT fk_orders_user
       FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL`
    );
  }
}

module.exports = { ensureOrderUserReference };
