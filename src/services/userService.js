const crypto = require('node:crypto');
const { promisify } = require('node:util');
const { getPool } = require('../db/pool');

const scrypt = promisify(crypto.scrypt);
const scryptOptions = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const passwordBytes = 64;

class UserError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'UserError';
    this.status = status;
  }
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, passwordBytes, scryptOptions);
  return [
    'scrypt',
    scryptOptions.N,
    scryptOptions.r,
    scryptOptions.p,
    salt.toString('base64'),
    hash.toString('base64'),
  ].join('$');
}

async function verifyPassword(password, encodedHash) {
  const [algorithm, cost, blockSize, parallelization, saltText, hashText] =
    encodedHash.split('$');
  if (
    algorithm !== 'scrypt' ||
    Number(cost) !== scryptOptions.N ||
    Number(blockSize) !== scryptOptions.r ||
    Number(parallelization) !== scryptOptions.p
  ) {
    return false;
  }

  const salt = Buffer.from(saltText, 'base64');
  const expected = Buffer.from(hashText, 'base64');
  if (salt.length !== 16 || expected.length !== passwordBytes) return false;

  const actual = await scrypt(password, salt, passwordBytes, scryptOptions);
  return crypto.timingSafeEqual(actual, expected);
}

function createUserService(poolProvider = getPool) {
  async function createUser(profile, password) {
    const id = crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    try {
      await poolProvider().execute(
        `INSERT INTO users
          (id, email, password_hash, name, phone, address, city, postal_code)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          profile.email,
          passwordHash,
          profile.name,
          profile.phone,
          profile.address,
          profile.city,
          profile.postalCode,
        ]
      );
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') {
        throw new UserError('An account already exists for that email.', 409);
      }
      throw error;
    }

    return getProfile(id);
  }

  async function authenticate(email, password) {
    const [rows] = await poolProvider().execute(
      `SELECT id, email, password_hash
       FROM users
       WHERE email = ?`,
      [email]
    );
    const user = rows[0];
    if (!user) {
      await hashPassword(password);
      return null;
    }

    return (await verifyPassword(password, user.password_hash))
      ? getProfile(user.id)
      : null;
  }

  async function getProfile(id) {
    const [rows] = await poolProvider().execute(
      `SELECT id, email, name, phone, address, city,
              postal_code AS postalCode, created_at
       FROM users
       WHERE id = ?`,
      [id]
    );
    return rows[0] || null;
  }

  return { createUser, authenticate, getProfile };
}

module.exports = {
  UserError,
  createUserService,
  hashPassword,
  verifyPassword,
  ...createUserService(),
};
