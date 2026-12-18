const assert = require('node:assert/strict');
const test = require('node:test');
const request = require('supertest');
const session = require('express-session');
const createApp = require('../src/app');
const { createCartService } = require('../src/services/cartService');
const { OrderError } = require('../src/services/orderService');

const product = {
  id: 42,
  name: 'Demo Headphones',
  description: 'Comfortable headphones for everyday listening.',
  price_cents: 7999,
  stock: 5,
  image_url: '/images/audio.svg',
};
const orderId = 'c0a80123-4567-489a-8abc-123456789abc';
const testUserId = 'd0a80123-4567-489a-8abc-123456789abc';
const testPassword = 'test-passphrase-123';
const validCustomer = {
  name: 'Avery Customer',
  email: 'avery@example.test',
  phone: '+1 555-123-4567',
  address: '123 Example Street',
  city: 'Springfield',
  postalCode: '90210',
};

function createTestApp(orderOverrides = {}) {
  const productService = {
    async listProducts() {
      return [product];
    },
    async getProductById(id) {
      return id === product.id ? product : null;
    },
  };
  const orders = {
    async placeOrder() {
      return orderId;
    },
    async getOrderById() {
      return {
        order: {
          id: orderId,
          customer_name: validCustomer.name,
          email: validCustomer.email,
          phone: validCustomer.phone,
          address: validCustomer.address,
          city: validCustomer.city,
          postal_code: validCustomer.postalCode,
          total_cents: 15998,
          created_at: new Date('2026-12-17T12:00:00Z'),
        },
        items: [
          {
            product_name: product.name,
            unit_price_cents: product.price_cents,
            quantity: 2,
          },
        ],
      };
    },
    async listOrdersForUser() {
      return [];
    },
    ...orderOverrides,
  };

  const users = {
    async createUser(profile) {
      return { id: testUserId, ...profile };
    },
    async authenticate(email, password) {
      return email === validCustomer.email && password === testPassword
        ? { id: testUserId, ...validCustomer }
        : null;
    },
    async getProfile(id) {
      return id === testUserId ? { id, ...validCustomer } : null;
    },
  };

  return createApp({
    products: productService,
    cart: createCartService(productService),
    orders,
    users,
    sessionStore: new session.MemoryStore(),
    sessionSecret: 'test-session-secret-with-sufficient-length',
  });
}

async function signIn(agent) {
  const login = await agent.get('/login').expect(200);
  const csrfToken = login.text.match(/name="_csrf" value="([^"]+)"/)?.[1];
  assert.ok(csrfToken);

  await agent
    .post('/login')
    .type('form')
    .send({
      _csrf: csrfToken,
      email: validCustomer.email,
      password: testPassword,
      returnTo: 'checkout',
    })
    .expect(303);
}

async function createCartAgent(app, quantity = 2) {
  const agent = request.agent(app);
  await signIn(agent);
  const productPage = await agent.get('/products/42').expect(200);
  const csrfToken = productPage.text.match(/name="_csrf" value="([^"]+)"/)?.[1];
  assert.ok(csrfToken);

  await agent
    .post('/cart/items')
    .type('form')
    .send({ _csrf: csrfToken, productId: '42', quantity: String(quantity) })
    .expect(303);

  return { agent, csrfToken };
}

function getCheckoutToken(html) {
  const token = html.match(/name="checkoutToken" value="([^"]+)"/)?.[1];
  assert.ok(token, 'checkout form should include an idempotency token');
  return token;
}

test('checkout redirects to cart when the cart is empty', async () => {
  const agent = request.agent(createTestApp());
  await signIn(agent);
  const response = await agent.get('/checkout').expect(303);
  assert.equal(response.headers.location, '/cart');
});

test('checkout requires a signed-in account', async () => {
  const response = await request(createTestApp()).get('/checkout').expect(303);
  assert.equal(response.headers.location, '/login?returnTo=checkout');
});

test('checkout previews current items and preserves invalid form values', async () => {
  const { agent, csrfToken } = await createCartAgent(createTestApp());
  const checkout = await agent.get('/checkout').expect(200);

  assert.match(checkout.text, /Order preview/);
  assert.match(checkout.text, /Demo Headphones × 2/);
  assert.match(checkout.text, /\$159\.98/);

  const response = await agent
    .post('/checkout')
    .type('form')
    .send({
      _csrf: csrfToken,
      checkoutToken: getCheckoutToken(checkout.text),
      name: 'Sam',
      email: 'not-an-email',
      phone: 'bad',
      address: '',
      city: '',
      postalCode: '',
    })
    .expect(400);

  assert.match(response.text, /Please correct the highlighted fields/);
  assert.match(response.text, /value="Sam"/);
  assert.match(response.text, /value="avery@example\.test"/);
  assert.match(response.text, /Enter a valid phone number/);
});

test('valid checkout redirects to an order visible only to its session', async () => {
  const { agent, csrfToken } = await createCartAgent(createTestApp());
  const checkout = await agent.get('/checkout').expect(200);

  const response = await agent
    .post('/checkout')
    .type('form')
    .send({
      _csrf: csrfToken,
      checkoutToken: getCheckoutToken(checkout.text),
      ...validCustomer,
    })
    .expect(303);
  assert.equal(response.headers.location, `/orders/${orderId}`);

  const summary = await agent.get(response.headers.location).expect(200);
  assert.match(summary.text, /Thank you, Avery Customer/);
  assert.match(summary.text, /Demo Headphones × 2/);
  assert.match(summary.text, /\$159\.98/);
  assert.match(summary.text, /123 Example Street/);
  assert.match(summary.text, /class="success-mark"/);
  assert.match(summary.text, /class="success-pop pop-one"/);
  assert.match(summary.text, /href="\/account\/orders">Back to order history/);

  const otherSession = await request(createTestApp())
    .get(response.headers.location)
    .expect(404);
  assert.match(otherSession.text, /only available in the session that placed them/);

  const emptyCart = await agent.get('/cart').expect(200);
  assert.match(emptyCart.text, /Your cart is empty/);
});

test('stale checkout token is rejected before creating an order', async () => {
  let placeOrderCalls = 0;
  const { agent, csrfToken } = await createCartAgent(
    createTestApp({
      async placeOrder() {
        placeOrderCalls += 1;
        return orderId;
      },
    })
  );
  const firstCheckout = await agent.get('/checkout').expect(200);
  const staleToken = getCheckoutToken(firstCheckout.text);
  await agent.get('/checkout').expect(200);

  const response = await agent
    .post('/checkout')
    .type('form')
    .send({
      _csrf: csrfToken,
      checkoutToken: staleToken,
      ...validCustomer,
    })
    .expect(409);

  assert.match(response.text, /checkout form is no longer valid/);
  assert.equal(placeOrderCalls, 0);
});

test('stock errors return to the cart with a clear message', async () => {
  const { agent, csrfToken } = await createCartAgent(
    createTestApp({
      async placeOrder() {
        throw new OrderError(
          'Not enough stock for Demo Headphones. Please review your cart.',
          409,
          'stock'
        );
      },
    })
  );
  const checkout = await agent.get('/checkout').expect(200);

  const response = await agent
    .post('/checkout')
    .type('form')
    .send({
      _csrf: csrfToken,
      checkoutToken: getCheckoutToken(checkout.text),
      ...validCustomer,
    })
    .expect(409);

  assert.match(response.text, /Not enough stock for Demo Headphones/);
  assert.match(response.text, /value="2"/);
});
