const assert = require('node:assert/strict');
const test = require('node:test');
const request = require('supertest');
const session = require('express-session');
const createApp = require('../src/app');
const { createCartService } = require('../src/services/cartService');

const products = [
  {
    id: 42,
    name: 'Demo Headphones',
    description: 'Comfortable headphones for everyday listening.',
    price_cents: 7999,
    stock: 5,
    image_url: '/images/audio.svg',
  },
];

function createTestApp() {
  const productService = {
    async listProducts() {
      return products;
    },
    async getProductById(id) {
      return products.find((product) => product.id === id) || null;
    },
  };

  return createApp({
    products: productService,
    cart: createCartService(productService),
    sessionStore: new session.MemoryStore(),
    sessionSecret: 'test-session-secret-with-sufficient-length',
  });
}

async function getCsrfToken(agent) {
  const response = await agent.get('/products/42').expect(200);
  const match = response.text.match(/name="_csrf" value="([^"]+)"/);
  assert.ok(match, 'product form should include a CSRF token');
  return match[1];
}

test('cart starts empty and can be opened from product navigation', async () => {
  const response = await request(createTestApp()).get('/cart');

  assert.equal(response.status, 200);
  assert.match(response.text, /Your cart is empty/);
  assert.match(response.text, /href="\/cart"/);
});

test('adding the same product increases its session quantity', async () => {
  const agent = request.agent(createTestApp());
  const csrfToken = await getCsrfToken(agent);

  await agent
    .post('/cart/items')
    .type('form')
    .send({ _csrf: csrfToken, productId: '42', quantity: '1' })
    .expect(303);
  await agent
    .post('/cart/items')
    .type('form')
    .send({ _csrf: csrfToken, productId: '42', quantity: '1' })
    .expect(303);

  const cart = await agent.get('/cart').expect(200);
  assert.match(cart.text, /value="2"/);
  assert.match(cart.text, /Cart <strong data-cart-count>2<\/strong>/);
  assert.match(cart.text, /\$159\.98/);
});

test('JSON add-to-cart returns the requested quantity and updated count', async () => {
  const agent = request.agent(createTestApp());
  const csrfToken = await getCsrfToken(agent);

  const added = await agent
    .post('/cart/items')
    .set('Accept', 'application/json')
    .set('X-CSRF-Token', csrfToken)
    .type('form')
    .send({ productId: '42', quantity: '3' })
    .expect(200);

  assert.equal(added.body.count, 3);
  assert.equal(added.body.items[0].quantity, 3);
  const cart = await agent.get('/cart').expect(200);
  assert.match(cart.text, /value="3"/);
  assert.match(cart.text, /\$239\.97/);
});

test('cart quantity can be updated and item removed', async () => {
  const agent = request.agent(createTestApp());
  const csrfToken = await getCsrfToken(agent);

  await agent
    .post('/cart/items')
    .type('form')
    .send({ _csrf: csrfToken, productId: '42', quantity: '1' })
    .expect(303);
  await agent
    .post('/cart/items/42')
    .type('form')
    .send({ _csrf: csrfToken, quantity: '3' })
    .expect(303);

  const updatedCart = await agent.get('/cart').expect(200);
  assert.match(updatedCart.text, /value="3"/);
  assert.match(updatedCart.text, /\$239\.97/);

  await agent
    .post('/cart/items/42/delete')
    .type('form')
    .send({ _csrf: csrfToken })
    .expect(303);

  const emptyCart = await agent.get('/cart').expect(200);
  assert.match(emptyCart.text, /Your cart is empty/);
});

test('JSON quantity update returns refreshed item and total values', async () => {
  const agent = request.agent(createTestApp());
  const csrfToken = await getCsrfToken(agent);

  await agent
    .post('/cart/items')
    .type('form')
    .send({ _csrf: csrfToken, productId: '42', quantity: '1' })
    .expect(303);

  const response = await agent
    .post('/cart/items/42')
    .set('Accept', 'application/json')
    .set('X-CSRF-Token', csrfToken)
    .type('form')
    .send({ quantity: '3' })
    .expect(200);

  assert.deepEqual(Object.keys(response.body).sort(), [
    'count',
    'items',
    'totalCents',
  ]);
  assert.equal(response.body.count, 3);
  assert.equal(response.body.totalCents, 23997);
  assert.deepEqual(response.body.items, [
    {
      id: 42,
      name: 'Demo Headphones',
      priceCents: 7999,
      quantity: 3,
      lineTotalCents: 23997,
    },
  ]);
});

test('JSON quantity update returns a structured stock error', async () => {
  const agent = request.agent(createTestApp());
  const csrfToken = await getCsrfToken(agent);

  const response = await agent
    .post('/cart/items/42')
    .set('Accept', 'application/json')
    .set('X-CSRF-Token', csrfToken)
    .type('form')
    .send({ quantity: '6' })
    .expect(409);

  assert.deepEqual(response.body, {
    error: 'Only 5 are currently in stock.',
  });
});

test('invalid quantities and quantities above stock are rejected', async () => {
  const agent = request.agent(createTestApp());
  const csrfToken = await getCsrfToken(agent);

  const invalidQuantity = await agent
    .post('/cart/items')
    .type('form')
    .send({ _csrf: csrfToken, productId: '42', quantity: '0' })
    .expect(400);
  assert.match(invalidQuantity.text, /Check the product and quantity/);

  const outOfStock = await agent
    .post('/cart/items')
    .type('form')
    .send({ _csrf: csrfToken, productId: '42', quantity: '6' })
    .expect(409);
  assert.match(outOfStock.text, /Only 5 are currently in stock/);

  await agent
    .post('/cart/items')
    .type('form')
    .send({ _csrf: csrfToken, productId: '42', quantity: '1' })
    .expect(303);
  const updateOutOfStock = await agent
    .post('/cart/items/42')
    .type('form')
    .send({ _csrf: csrfToken, quantity: '6' })
    .expect(409);
  assert.match(updateOutOfStock.text, /Only 5 are currently in stock/);
});

test('POST requests without a valid CSRF token are rejected', async () => {
  const agent = request.agent(createTestApp());
  await getCsrfToken(agent);

  const response = await agent
    .post('/cart/items')
    .type('form')
    .send({ productId: '42', quantity: '1', _csrf: 'wrong-token' })
    .expect(403);

  assert.match(response.text, /This request couldn't be verified/);
});

test('JSON POST requests without a valid CSRF token return JSON errors', async () => {
  const response = await request(createTestApp())
    .post('/cart/items/42')
    .set('Accept', 'application/json')
    .type('form')
    .send({ quantity: '1', _csrf: 'wrong-token' })
    .expect(403);

  assert.deepEqual(response.body, {
    error: 'Refresh the page and try again.',
  });
});
