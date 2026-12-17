const assert = require('node:assert/strict');
const test = require('node:test');
const request = require('supertest');
const session = require('express-session');
const createApp = require('../src/app');
const { createCartService } = require('../src/services/cartService');

const product = {
  id: 42,
  name: 'Demo Headphones',
  description: 'Comfortable headphones for everyday listening.',
  price_cents: 7999,
  stock: 5,
  image_url: '/images/audio.svg',
};

function createTestApp({ postRateLimit, listProducts } = {}) {
  const productService = {
    async listProducts() {
      return listProducts ? listProducts() : [product];
    },
    async getProductById(id) {
      return id === product.id ? product : null;
    },
  };

  return createApp({
    products: productService,
    cart: createCartService(productService),
    orders: {
      async placeOrder() {
        return 'c0a80123-4567-489a-8abc-123456789abc';
      },
      async getOrderById() {
        return null;
      },
    },
    sessionStore: new session.MemoryStore(),
    sessionSecret: 'test-session-secret-with-sufficient-length',
    postRateLimit,
  });
}

test('security headers are applied to app responses', async () => {
  const response = await request(createTestApp()).get('/health').expect(200);

  assert.match(response.headers['content-security-policy'], /default-src 'self'/);
  assert.equal(response.headers['x-content-type-options'], 'nosniff');
  assert.equal(response.headers['x-frame-options'], 'SAMEORIGIN');
});

test('unknown paths render a friendly 404 page', async () => {
  const response = await request(createTestApp()).get('/not-a-page').expect(404);

  assert.match(response.text, /We couldn't find that page/);
  assert.doesNotMatch(response.text, /Error:|at .*\.js:/);
});

test('request body size is limited with a friendly 413 page', async () => {
  const response = await request(createTestApp())
    .post('/checkout')
    .type('form')
    .send({ extra: 'x'.repeat(12 * 1024) })
    .expect(413);

  assert.match(response.text, /This request is too large/);
  assert.doesNotMatch(response.text, /PayloadTooLargeError|at .*\.js:/);
});

test('unhandled errors render a generic 500 page without stack details', async () => {
  const originalError = console.error;
  console.error = () => {};
  try {
    const response = await request(
      createTestApp({
        async listProducts() {
          throw new Error('PRIVATE_TEST_DETAIL');
        },
      })
    )
      .get('/')
      .expect(500);

    assert.match(response.text, /We couldn't load the shop/);
    assert.doesNotMatch(response.text, /PRIVATE_TEST_DETAIL|at .*\.js:/);
  } finally {
    console.error = originalError;
  }
});

test('POST rate limit returns 429 after the configured request count', async () => {
  const agent = request.agent(createTestApp({ postRateLimit: 2 }));
  const productPage = await agent.get('/products/42').expect(200);
  const csrfToken = productPage.text.match(/name="_csrf" value="([^"]+)"/)?.[1];
  assert.ok(csrfToken);

  for (let attempt = 0; attempt < 2; attempt++) {
    await agent
      .post('/cart/items')
      .type('form')
      .send({ _csrf: csrfToken, productId: '42', quantity: '1' })
      .expect(303);
  }

  const limited = await agent
    .post('/cart/items')
    .type('form')
    .send({ _csrf: csrfToken, productId: '42', quantity: '1' })
    .expect(429);
  assert.match(limited.text, /Too many requests were received/);
  assert.ok(limited.headers['ratelimit-limit']);

  const limitedJson = await agent
    .post('/cart/items')
    .set('Accept', 'application/json')
    .type('form')
    .send({ _csrf: csrfToken, productId: '42', quantity: '1' })
    .expect(429);
  assert.deepEqual(limitedJson.body, {
    error: 'Too many requests. Please try again later.',
  });
});
