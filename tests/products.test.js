const assert = require('node:assert/strict');
const test = require('node:test');
const request = require('supertest');
const session = require('express-session');
const createApp = require('../src/app');

const product = {
  id: 42,
  name: 'Demo Headphones',
  description: 'Comfortable headphones for everyday listening.',
  price_cents: 7999,
  stock: 3,
  image_url: '/images/audio.svg',
};

function createTestApp(overrides = {}) {
  const service = {
    async listProducts() {
      return [product];
    },
    async getProductById() {
      return product;
    },
    ...overrides,
  };

  return createApp({
    products: service,
    sessionStore: new session.MemoryStore(),
    sessionSecret: 'test-session-secret-with-sufficient-length',
  });
}

test('home page renders products, prices, and local images', async () => {
  const response = await request(createTestApp()).get('/');

  assert.equal(response.status, 200);
  assert.match(response.text, /Demo Headphones/);
  assert.match(response.text, /\$79\.99/);
  assert.match(response.text, /\/images\/audio\.svg/);
  assert.match(response.text, /data-add-to-cart-form/);
  assert.match(response.text, /Add to cart/);
  assert.match(response.text, /data-category-filter="audio"/);
});

test('product detail renders stock and description', async () => {
  const response = await request(createTestApp()).get('/products/42');

  assert.equal(response.status, 200);
  assert.match(response.text, /Demo Headphones/);
  assert.match(response.text, /3 available/);
  assert.match(response.text, /Comfortable headphones/);
  assert.match(response.text, /data-add-to-cart-form/);
  assert.match(response.text, /\/js\/product\.js/);
});

test('out-of-stock product is clearly marked unavailable', async () => {
  const response = await request(
    createTestApp({
      async getProductById() {
        return { ...product, stock: 0 };
      },
    })
  ).get('/products/42');

  assert.equal(response.status, 200);
  assert.match(response.text, /Out of stock/);
  assert.match(response.text, /Currently unavailable/);
});

test('unknown numeric product returns a friendly 404', async () => {
  const response = await request(
    createTestApp({
      async getProductById() {
        return null;
      },
    })
  ).get('/products/999999');

  assert.equal(response.status, 404);
  assert.match(response.text, /We couldn't find that product/);
  assert.match(response.text, /Browse products/);
});

test('non-numeric product ID returns a 404 without querying the service', async () => {
  let queried = false;
  const response = await request(
    createTestApp({
      async getProductById() {
        queried = true;
        return product;
      },
    })
  ).get('/products/not-a-number');

  assert.equal(response.status, 404);
  assert.equal(queried, false);
  assert.match(response.text, /We couldn't find that product/);
});
