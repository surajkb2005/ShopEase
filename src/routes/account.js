const express = require('express');
const { rateLimit } = require('express-rate-limit');
const userService = require('../services/userService');
const orderService = require('../services/orderService');
const { UserError } = require('../services/userService');
const { loginSchema, registerSchema } = require('../validators/account');

function createAccountRouter({
  users = userService,
  orders = orderService,
} = {}) {
  const router = express.Router();
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    handler(req, res) {
      return res.status(429).render('errors/429', {
        title: 'Too many requests',
        cartCount: res.locals.cartCount || 0,
      });
    },
  });

  function redirectTarget(value) {
    return value === 'checkout' ? '/checkout' : '/account';
  }

  function fieldErrors(issues) {
    return Object.fromEntries(issues.map((issue) => [issue.path[0], issue.message]));
  }

  function requireAccount(req, res, next) {
    if (!req.currentUser) {
      return res.redirect(303, '/login');
    }
    return next();
  }

  function regenerateSession(req, userId) {
    const cart = { ...(req.session.cart || {}) };
    const orderIds = [...(req.session.orderIds || [])];

    return new Promise((resolve, reject) => {
      req.session.regenerate((error) => {
        if (error) return reject(error);
        req.session.userId = userId;
        req.session.cart = cart;
        req.session.orderIds = orderIds;
        req.session.save((saveError) => {
          if (saveError) return reject(saveError);
          return resolve();
        });
      });
    });
  }

  router.get('/register', (req, res) => {
    if (req.currentUser) return res.redirect(303, '/account');
    return res.render('account/register', {
      title: 'ShopEase | Create account',
      customer: {},
      errors: {},
      error: null,
      returnTo: req.query.returnTo === 'checkout' ? 'checkout' : 'account',
    });
  });

  router.post('/register', async (req, res) => {
    const body = req.body || {};
    const result = registerSchema.safeParse(body);
    const returnTo = body.returnTo === 'checkout' ? 'checkout' : 'account';
    const customer = {
      name: body.name || '',
      email: body.email || '',
      phone: body.phone || '',
      address: body.address || '',
      city: body.city || '',
      postalCode: body.postalCode || '',
    };

    if (!result.success) {
      return res.status(400).render('account/register', {
        title: 'ShopEase | Create account',
        customer,
        errors: fieldErrors(result.error.issues),
        error: 'Please correct the highlighted fields.',
        returnTo,
      });
    }

    try {
      const { confirmPassword, password, ...profile } = result.data;
      const user = await users.createUser(profile, password);
      await regenerateSession(req, user.id);
      return res.redirect(303, redirectTarget(returnTo));
    } catch (error) {
      if (!(error instanceof UserError)) throw error;
      return res.status(error.status).render('account/register', {
        title: 'ShopEase | Create account',
        customer,
        errors: {},
        error: error.message,
        returnTo,
      });
    }
  });

  router.get('/login', (req, res) => {
    if (req.currentUser) return res.redirect(303, redirectTarget(req.query.returnTo));
    return res.render('account/login', {
      title: 'ShopEase | Sign in',
      email: '',
      error: null,
      returnTo: req.query.returnTo === 'checkout' ? 'checkout' : 'account',
    });
  });

  router.post('/login', loginLimiter, async (req, res) => {
    const body = req.body || {};
    const returnTo = body.returnTo === 'checkout' ? 'checkout' : 'account';
    const result = loginSchema.safeParse(body);
    if (!result.success) {
      return res.status(400).render('account/login', {
        title: 'ShopEase | Sign in',
        email: body.email || '',
        error: 'Enter a valid email address and password.',
        returnTo,
      });
    }

    const user = await users.authenticate(result.data.email, result.data.password);
    if (!user) {
      return res.status(401).render('account/login', {
        title: 'ShopEase | Sign in',
        email: result.data.email,
        error: 'Email or password is incorrect.',
        returnTo,
      });
    }

    await regenerateSession(req, user.id);
    return res.redirect(303, redirectTarget(returnTo));
  });

  router.get('/account', requireAccount, (req, res) =>
    res.render('account/show', {
      title: 'ShopEase | Your account',
      user: req.currentUser,
    })
  );

  router.get('/account/orders', requireAccount, async (req, res) =>
    res.render('account/orders', {
      title: 'ShopEase | Your orders',
      orders: await orders.listOrdersForUser(req.currentUser.id),
    })
  );

  router.post('/logout', requireAccount, (req, res, next) => {
    req.session.destroy((error) => {
      if (error) return next(error);
      res.clearCookie('shopease.sid', {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
      });
      return res.redirect(303, '/');
    });
  });

  return router;
}

module.exports = createAccountRouter;
