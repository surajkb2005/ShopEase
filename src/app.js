const express = require('express');
const path = require('node:path');
const createSessionMiddleware = require('./middleware/session');
const csrf = require('./middleware/csrf');
const cartLocals = require('./middleware/cartLocals');
const createProductRouter = require('./routes/products');
const createCartRouter = require('./routes/cart');
const createCheckoutRouter = require('./routes/checkout');
const createOrdersRouter = require('./routes/orders');
const productService = require('./services/productService');
const cartService = require('./services/cartService');
const orderService = require('./services/orderService');

function createApp({
  products = productService,
  cart = cartService,
  orders = orderService,
  sessionStore,
  sessionSecret,
} = {}) {
  const app = express();

  app.set('trust proxy', 1);
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));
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

  app.use(express.static(path.join(__dirname, 'public')));
  app.use(express.urlencoded({ extended: false }));
  const sessionMiddleware = createSessionMiddleware({
    secret: sessionSecret,
    store: sessionStore,
  });
  app.use(sessionMiddleware);
  app.locals.sessionStore = sessionMiddleware.store;
  app.use(cartLocals);
  app.use(csrf);

  app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use(createProductRouter(products));
  app.use(createCartRouter(cart));
  app.use(createCheckoutRouter({ cart, orders }));
  app.use(createOrdersRouter(orders));

  app.use((req, res) => {
    res.status(404).render('errors/404', {
      title: 'Page not found',
    });
  });

  app.use((error, req, res, next) => {
    console.error(error);
    if (res.headersSent) return next(error);
    return res.status(500).render('errors/500', {
      title: 'Something went wrong',
    });
  });

  return app;
}

module.exports = createApp;
