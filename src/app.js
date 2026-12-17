const express = require('express');
const path = require('node:path');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const createSessionMiddleware = require('./middleware/session');
const csrf = require('./middleware/csrf');
const cartLocals = require('./middleware/cartLocals');
const createCurrentUserMiddleware = require('./middleware/currentUser');
const createAccountRouter = require('./routes/account');
const createProductRouter = require('./routes/products');
const createCartRouter = require('./routes/cart');
const createCheckoutRouter = require('./routes/checkout');
const createOrdersRouter = require('./routes/orders');
const productService = require('./services/productService');
const cartService = require('./services/cartService');
const orderService = require('./services/orderService');
const userService = require('./services/userService');

function createApp({
  products = productService,
  cart = cartService,
  orders = orderService,
  users = userService,
  sessionStore,
  sessionSecret,
  postRateLimit = 30,
} = {}) {
  const app = express();

  app.set('trust proxy', 1);
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));
  app.locals.currentUser = null;
  app.locals.formatPrice = (priceCents) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(priceCents / 100);
  app.locals.formatDate = (date) =>
    new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(date));

  app.use(helmet());
  app.use(express.static(path.join(__dirname, 'public')));
  app.use(express.urlencoded({ extended: false, limit: '10kb', parameterLimit: 100 }));
  const sessionMiddleware = createSessionMiddleware({
    secret: sessionSecret,
    store: sessionStore,
  });
  app.use(sessionMiddleware);
  app.locals.sessionStore = sessionMiddleware.store;
  app.use(cartLocals);
  const postLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: postRateLimit,
    standardHeaders: true,
    legacyHeaders: false,
    handler(req, res) {
      if (req.accepts(['html', 'json']) === 'json') {
        return res
          .status(429)
          .json({ error: 'Too many requests. Please try again later.' });
      }
      return res.status(429).render('errors/429', {
        title: 'Too many requests',
        cartCount: res.locals.cartCount || 0,
      });
    },
  });
  app.use((req, res, next) => {
    if (req.method !== 'POST') return next();
    return postLimiter(req, res, next);
  });
  app.use(csrf);

  app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use(createCurrentUserMiddleware(users));
  app.use(createAccountRouter({ users, orders }));
  app.use(createProductRouter(products));
  app.use(createCartRouter(cart));
  app.use(createCheckoutRouter({ cart, orders }));
  app.use(createOrdersRouter(orders));

  app.use((req, res) => {
    res.status(404).render('errors/page-404', {
      title: 'Page not found',
    });
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.status === 413 || error.type === 'entity.too.large') {
      return res.status(413).render('errors/413', {
        title: 'Request is too large',
        cartCount: res.locals.cartCount || 0,
      });
    }
    if (error.status >= 400 && error.status < 500) {
      return res.status(error.status).render('errors/400', {
        title: 'Request could not be processed',
        cartCount: res.locals.cartCount || 0,
      });
    }
    console.error(error);
    return res.status(500).render('errors/500', {
      title: 'Something went wrong',
      cartCount: res.locals.cartCount || 0,
    });
  });

  return app;
}

module.exports = createApp;
