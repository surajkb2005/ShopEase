const express = require('express');
const productService = require('../services/productService');

function createProductRouter(service = productService) {
  const router = express.Router();

  router.get('/', async (req, res) => {
    const products = await service.listProducts();
    res.render('products/index', {
      title: 'ShopEase | Products',
      products,
    });
  });

  router.get('/products/:id', async (req, res) => {
    if (!/^[1-9]\d*$/.test(req.params.id)) {
      return res.status(404).render('errors/404', {
        title: 'Product not found',
      });
    }

    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id)) {
      return res.status(404).render('errors/404', {
        title: 'Product not found',
      });
    }

    const product = await service.getProductById(id);
    if (!product) {
      return res.status(404).render('errors/404', {
        title: 'Product not found',
      });
    }

    return res.render('products/show', {
      title: `ShopEase | ${product.name}`,
      product,
    });
  });

  return router;
}

module.exports = createProductRouter;
