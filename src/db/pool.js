const mysql = require('mysql2/promise');

let pool;

function getConnectionOptions() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is required to access the database');
  }

  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('DATABASE_URL must be a valid MySQL connection URL');
  }

  const database = decodeURIComponent(url.pathname.slice(1));
  if (url.protocol !== 'mysql:' || !url.hostname || !database) {
    throw new Error('DATABASE_URL must include a MySQL host and database name');
  }

  const dbSsl = process.env.DB_SSL || 'false';
  if (!['true', 'false'].includes(dbSsl.toLowerCase())) {
    throw new Error('DB_SSL must be true or false');
  }
  const isLoopbackHost = ['localhost', '127.0.0.1', '::1'].includes(
    url.hostname.toLowerCase()
  );
  const useSsl = dbSsl.toLowerCase() === 'true' || !isLoopbackHost;

  return {
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database,
    ssl: useSsl ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
    allowPublicKeyRetrieval: !useSsl && isLoopbackHost,
    connectionLimit: 5,
    waitForConnections: true,
    connectTimeout: 10000,
  };
}

function getPool() {
  if (pool) return pool;
  pool = mysql.createPool(getConnectionOptions());

  return pool;
}

async function closePool() {
  if (!pool) return;
  const currentPool = pool;
  pool = undefined;
  await currentPool.end();
}

module.exports = { getConnectionOptions, getPool, closePool };
