const crypto = require('node:crypto');

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

function csrf(req, res, next) {
  if (safeMethods.has(req.method)) {
    req.session.csrfToken ||= crypto.randomBytes(32).toString('hex');
    res.locals.csrfToken = req.session.csrfToken;
    return next();
  }

  const submittedToken = req.body?._csrf || req.get('x-csrf-token');
  const expectedToken = req.session.csrfToken || '';
  const submittedBuffer =
    typeof submittedToken === 'string' ? Buffer.from(submittedToken) : Buffer.alloc(0);
  const expectedBuffer = Buffer.from(expectedToken);
  if (
    submittedBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(submittedBuffer, expectedBuffer)
  ) {
    if (req.accepts(['html', 'json']) === 'json') {
      return res.status(403).json({ error: 'Refresh the page and try again.' });
    }
    return res.status(403).render('errors/403', {
      title: 'Request could not be verified',
    });
  }

  res.locals.csrfToken = req.session.csrfToken;
  return next();
}

module.exports = csrf;
