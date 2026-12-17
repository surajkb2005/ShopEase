const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const { getConnectionOptions } = require('../db/pool');

function createSessionMiddleware({ secret, store } = {}) {
  const sessionSecret = secret || process.env.SESSION_SECRET;
  if (!sessionSecret || sessionSecret === 'replace-with-a-long-random-secret') {
    throw new Error('Set SESSION_SECRET to a private random value before starting the app');
  }

  const sessionStore =
    store ||
    new MySQLStore({
      ...getConnectionOptions(),
      createDatabaseTable: true,
    });

  const middleware = session({
    name: 'shopease.sid',
    secret: sessionSecret,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 24 * 60 * 60 * 1000,
    },
  });

  middleware.store = sessionStore;
  return middleware;
}

module.exports = createSessionMiddleware;
