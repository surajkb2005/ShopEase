const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const test = require('node:test');
const request = require('supertest');
const session = require('express-session');
const createApp = require('../src/app');
const { createCartService } = require('../src/services/cartService');
const { UserError, hashPassword, verifyPassword } = require('../src/services/userService');

const orderId = 'c0a80123-4567-489a-8abc-123456789abc';
const password = 'correct-horse-battery';
const profile = {
  name: 'Taylor Example',
  email: 'taylor@example.test',
  phone: '+1 555-123-4567',
  address: '123 Example Street',
  city: 'Springfield',
  postalCode: '90210',
};
const product = {
  id: 42,
  name: 'Demo Headphones',
  description: 'Comfortable headphones for everyday listening.',
  price_cents: 7999,
  stock: 5,
  image_url: '/images/audio.svg',
};

function createAccountTestApp() {
  const accounts = new Map();
  const orderLookups = [];
  const productService = {
    async listProducts() {
      return [product];
    },
    async getProductById(id) {
      return id === product.id ? product : null;
    },
  };
  const users = {
    async createUser(account, submittedPassword) {
      if (accounts.has(account.email)) {
        throw new UserError('An account already exists for that email.', 409);
      }
      const user = { id: crypto.randomUUID(), ...account };
      accounts.set(user.id, { user, password: submittedPassword });
      return user;
    },
    async authenticate(email, submittedPassword) {
      const account = [...accounts.values()].find(
        ({ user }) => user.email === email
      );
      return account && account.password === submittedPassword
        ? account.user
        : null;
    },
    async getProfile(id) {
      return accounts.get(id)?.user || null;
    },
  };
  const orders = {
    async placeOrder() {
      return orderId;
    },
    async getOrderById(id, userId) {
      orderLookups.push({ id, userId });
      if (id !== orderId || (userId && !accounts.has(userId))) return null;
      return {
        order: {
          id,
          customer_name: profile.name,
          email: profile.email,
          phone: profile.phone,
          address: profile.address,
          city: profile.city,
          postal_code: profile.postalCode,
          total_cents: 0,
          created_at: new Date('2026-12-17T12:00:00Z'),
        },
        items: [],
      };
    },
    async listOrdersForUser(userId) {
      orderLookups.push({ userId });
      return accounts.has(userId)
        ? [{ id: orderId, total_cents: 0, created_at: new Date() }]
        : [];
    },
  };

  return {
    app: createApp({
      products: productService,
      cart: createCartService(productService),
      orders,
      users,
      sessionStore: new session.MemoryStore(),
      sessionSecret: 'test-session-secret-with-sufficient-length',
    }),
    orderLookups,
  };
}

function getCsrfToken(html) {
  const token = html.match(/name="_csrf" value="([^"]+)"/)?.[1];
  assert.ok(token);
  return token;
}

async function registerAccount(agent, returnTo = 'account') {
  const page = await agent
    .get(`/register${returnTo === 'checkout' ? '?returnTo=checkout' : ''}`)
    .expect(200);
  return agent
    .post('/register')
    .type('form')
    .send({
      _csrf: getCsrfToken(page.text),
      returnTo,
      ...profile,
      password,
      confirmPassword: password,
    });
}

test('passwords are salted and verified without storing the original password', async () => {
  const firstHash = await hashPassword(password);
  const secondHash = await hashPassword(password);

  assert.notEqual(firstHash, password);
  assert.notEqual(firstHash, secondHash);
  assert.equal(await verifyPassword(password, firstHash), true);
  assert.equal(await verifyPassword('incorrect-password', firstHash), false);
});

test('registration preserves the cart and saves a profile for checkout', async () => {
  const { app } = createAccountTestApp();
  const agent = request.agent(app);
  const productPage = await agent.get('/products/42').expect(200);

  await agent
    .post('/cart/items')
    .type('form')
    .send({
      _csrf: getCsrfToken(productPage.text),
      productId: '42',
      quantity: '2',
    })
    .expect(303);

  const registration = await registerAccount(agent, 'checkout');
  assert.equal(registration.status, 303);
  assert.equal(registration.headers.location, '/checkout');

  const checkout = await agent.get('/checkout').expect(200);
  assert.match(checkout.text, /Demo Headphones × 2/);
  assert.match(checkout.text, /value="Taylor Example"/);
  assert.match(checkout.text, /value="taylor@example\.test"[^>]*readonly/);

  const account = await agent.get('/account').expect(200);
  assert.match(account.text, /Hello, Taylor Example/);
  assert.match(account.text, /123 Example Street/);
});

test('account order history and order summaries are scoped to the signed-in user', async () => {
  const { app, orderLookups } = createAccountTestApp();
  const agent = request.agent(app);
  await registerAccount(agent);

  const history = await agent.get('/account/orders').expect(200);
  assert.match(history.text, /Order history/);
  assert.match(history.text, new RegExp(`/orders/${orderId}`));

  await agent.get(`/orders/${orderId}`).expect(200);
  assert.equal(orderLookups[0].userId !== undefined, true);

  const otherSession = await request(app).get(`/orders/${orderId}`).expect(404);
  assert.match(otherSession.text, /only available in the session that placed them/);
});

test('logout clears account access', async () => {
  const { app } = createAccountTestApp();
  const agent = request.agent(app);
  await registerAccount(agent);

  const account = await agent.get('/account').expect(200);
  await agent
    .post('/logout')
    .type('form')
    .send({ _csrf: getCsrfToken(account.text) })
    .expect(303)
    .expect('Location', '/');

  await agent.get('/account').expect(303).expect('Location', '/login');
});
