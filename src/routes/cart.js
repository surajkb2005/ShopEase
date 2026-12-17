const express = require('express');
const cartService = require('../services/cartService');
const { CartError } = require('../services/cartService');
const { addItemSchema, updateItemSchema } = require('../validators/cart');

function createCartRouter(service = cartService) {
  const router = express.Router();

  async function renderCart(req, res, { status = 200, error } = {}) {
    const cart = await service.getCart(req.session.cart || {});
    if (wantsJson(req)) {
      if (error) return res.status(status).json({ error });
      return res.status(status).json({
        items: cart.items.map(
          ({ id, name, price_cents, quantity, lineTotalCents }) => ({
            id,
            name,
            priceCents: price_cents,
            quantity,
            lineTotalCents,
          })
        ),
        totalCents: cart.totalCents,
        count: cart.itemCount,
      });
    }

    return res.status(status).render('cart/index', {
      title: 'ShopEase | Your cart',
      ...cart,
      error,
    });
  }

  function wantsJson(req) {
    return req.accepts(['html', 'json']) === 'json';
  }

  function getValidationMessage(result) {
    return result.success
      ? null
      : 'Check the product and quantity, then try again.';
  }

  router.get('/cart', async (req, res) => {
    return renderCart(req, res);
  });

  router.post('/cart/items', async (req, res) => {
    const parsed = addItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return renderCart(req, res, {
        status: 400,
        error: getValidationMessage(parsed),
      });
    }

    try {
      req.session.cart = await service.addItem(
        req.session.cart || {},
        parsed.data.productId,
        parsed.data.quantity
      );
      if (wantsJson(req)) return renderCart(req, res);
      return res.redirect(303, '/cart');
    } catch (error) {
      if (!(error instanceof CartError)) throw error;
      return renderCart(req, res, { status: error.status, error: error.message });
    }
  });

  router.post('/cart/items/:id', async (req, res) => {
    const parsed = updateItemSchema.safeParse({
      id: req.params.id,
      quantity: req.body.quantity,
    });
    if (!parsed.success) {
      return renderCart(req, res, {
        status: 400,
        error: getValidationMessage(parsed),
      });
    }

    try {
      req.session.cart = await service.setQuantity(
        req.session.cart || {},
        parsed.data.id,
        parsed.data.quantity
      );
      if (wantsJson(req)) return renderCart(req, res);
      return res.redirect(303, '/cart');
    } catch (error) {
      if (!(error instanceof CartError)) throw error;
      return renderCart(req, res, { status: error.status, error: error.message });
    }
  });

  router.post('/cart/items/:id/delete', async (req, res) => {
    const parsed = updateItemSchema.shape.id.safeParse(req.params.id);
    if (!parsed.success) {
      return renderCart(req, res, {
        status: 400,
        error: 'That cart item could not be removed.',
      });
    }

    req.session.cart = service.removeItem(req.session.cart || {}, parsed.data);
    return res.redirect(303, '/cart');
  });

  return router;
}

module.exports = createCartRouter;
