function createCurrentUserMiddleware(users) {
  return async function currentUser(req, res, next) {
    res.locals.currentUser = null;
    if (!req.session.userId) return next();

    const user = await users.getProfile(req.session.userId);
    if (!user) {
      delete req.session.userId;
      return next();
    }

    res.set('Cache-Control', 'no-store');
    req.currentUser = user;
    res.locals.currentUser = user;
    return next();
  };
}

module.exports = createCurrentUserMiddleware;
