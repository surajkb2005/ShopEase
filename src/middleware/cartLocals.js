function cartLocals(req, res, next) {
  const cart = req.session.cart || {};
  res.locals.cartCount = Object.values(cart).reduce((count, quantity) => {
    return Number.isSafeInteger(quantity) && quantity > 0
      ? count + quantity
      : count;
  }, 0);
  next();
}

module.exports = cartLocals;
