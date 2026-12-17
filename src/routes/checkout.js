const crypto = require('node:crypto');
const express = require('express');
const cartService = require('../services/cartService');
const orderService = require('../services/orderService');
const { OrderError } = require('../services/orderService');
const { checkoutSchema } = require('../validators/checkout');

function createCheckoutRouter({
  cart = cartService,
  orders = orderService,
} = {}) {
  const router = express.Router();

  function savedCustomer(req) {
    const user = req.currentUser || {};
    return {
      name: user.name || '',
      email: user.email || '',
      phone: user.phone || '',
      address: user.address || '',
      city: user.city || '',
      postalCode: user.postalCode || '',
    };
  }

  async function renderCheckout(req, res, options = {}) {
    const {
      status = 200,
      customer = savedCustomer(req),
      errors = {},
      error,
    } = options;
    const summary = await cart.getCart(req.session.cart || {});
    return res.status(status).render('checkout/index', {
      title: 'ShopEase | Checkout',
      ...summary,
      customer,
      errors,
      error,
      checkoutToken: req.session.checkoutToken,
    });
  }

  function getCustomer(req) {
    const body = req.body || {};
    return {
      name: body.name || '',
      email: req.currentUser.email,
      phone: body.phone || '',
      address: body.address || '',
      city: body.city || '',
      postalCode: body.postalCode || '',
    };
  }

  function getFieldErrors(issues) {
    return Object.fromEntries(
      issues.map((issue) => [issue.path[0], issue.message])
    );
  }

  router.get('/checkout', async (req, res) => {
    if (!req.currentUser) {
      return res.redirect(303, '/login?returnTo=checkout');
    }
    if (!Object.keys(req.session.cart || {}).length) {
      return res.redirect(303, '/cart');
    }
    req.session.checkoutToken = crypto.randomUUID();
    return renderCheckout(req, res);
  });

  router.post('/checkout', async (req, res) => {
    if (!req.currentUser) {
      return res.redirect(303, '/login?returnTo=checkout');
    }
    const customer = getCustomer(req);
    const parsed = checkoutSchema.safeParse({
      checkoutToken: req.body?.checkoutToken,
      ...customer,
    });
    if (!parsed.success) {
      return renderCheckout(req, res, {
        status: 400,
        customer,
        errors: getFieldErrors(parsed.error.issues),
        error: 'Please correct the highlighted fields.',
      });
    }

    if (
      !req.session.checkoutToken ||
      parsed.data.checkoutToken !== req.session.checkoutToken
    ) {
      return renderCheckout(req, res, {
        status: 409,
        customer,
        error: 'This checkout form is no longer valid. Return to your cart and try again.',
      });
    }

    try {
      const orderId = await orders.placeOrder(
        req.session.cart || {},
        parsed.data,
        parsed.data.checkoutToken,
        req.currentUser.id
      );
      req.session.orderIds = [...new Set([...(req.session.orderIds || []), orderId])];
      req.session.cart = {};
      return res.redirect(303, `/orders/${orderId}`);
    } catch (error) {
      if (!(error instanceof OrderError)) throw error;
      if (error.kind === 'stock') {
        const summary = await cart.getCart(req.session.cart || {});
        return res.status(error.status).render('cart/index', {
          title: 'ShopEase | Your cart',
          ...summary,
          error: error.message,
        });
      }
      return renderCheckout(req, res, {
        status: error.status,
        customer,
        error: error.message,
      });
    }
  });

  return router;
}

module.exports = createCheckoutRouter;
