const express = require('express');
const path = require('node:path');
const createProductRouter = require('./routes/products');
const productService = require('./services/productService');

function createApp({ products = productService } = {}) {
  const app = express();

  app.set('trust proxy', 1);
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));
  app.locals.formatPrice = (priceCents) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(priceCents / 100);

  app.use(express.static(path.join(__dirname, 'public')));

  app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use(createProductRouter(products));

  app.use((req, res) => {
    res.status(404).render('errors/404', {
      title: 'Page not found',
      cartCount: 0,
    });
  });

  app.use((error, req, res, next) => {
    console.error(error);
    if (res.headersSent) return next(error);
    return res.status(500).render('errors/500', {
      title: 'Something went wrong',
      cartCount: 0,
    });
  });

  return app;
}

module.exports = createApp;
