# ShopEase

ShopEase is a small e-commerce MVP with a product catalogue, shopping cart,
user accounts, checkout, and order history. Payments are outside the current
scope.

## Live Demo
[Open ShopEase](https://shopease-ybdo.onrender.com/)

## Project status

The public Render site is available. Read-only checks confirmed the home page,
health endpoint, product detail, and empty cart. A live checkout was not
submitted because it would store an order and customer details; use a local
test database for full checkout verification. The current source adds accounts
and requires sign-in to check out; these updates are not live until deployed.

The phase-by-phase scope, progress, and testing instructions are maintained in
[BUILD_PROGRESS.md](./BUILD_PROGRESS.md).

## Technology

- Node.js 24 and Express 5
- EJS, plain CSS, and vanilla JavaScript
- MySQL-compatible database with `mysql2`
- MySQL-backed server-side sessions
- `node:test` and Supertest
- Render hosting

## Local setup

Use Node.js 24 or newer (`.nvmrc` specifies 24.24.0). Product prices are
stored as integer cents and displayed in USD.

```powershell
npm ci
Copy-Item .env.example .env
mysql -u root -p -e "CREATE DATABASE shop;"
npm run db:setup
npm run dev
```

If `.env` already exists, skip the copy command.
Set `DATABASE_URL` in `.env` to a MySQL account that can access the `shop`
database, and replace the `SESSION_SECRET` placeholder with a random private
value. Keep credentials out of Git. For local MySQL, set `DB_SSL=false`; set it
to `true` for the hosted TiDB connection. Run `npm run db:setup` after updating
to apply the account schema migration while preserving existing orders.

Check the product catalogue and cart in a browser at `http://localhost:3000`.
Sessions are stored in the MySQL `sessions` table and the server waits for that
table to be ready before listening. Test the health endpoint and run the route
tests with:

```powershell
Invoke-RestMethod http://localhost:3000/health
npm test
```

Seed setup is safe to repeat: it creates the schema if missing and leaves
existing products unchanged. Cart tests use an in-memory test session store;
the local app uses the configured MySQL session store.

The standard test command does not need MySQL. For the real order transaction
test, create a separate local database such as `shop_test`, set
`TEST_DATABASE_URL` in `.env` to that database, then run:

```powershell
npm run test:db
```

The test refuses remote hosts or database names that do not end in `_test`. It
checks order idempotency, concurrent checkout submissions, stock reduction, and
transaction rollback, account ownership, and profile updates, then removes its
temporary records.

On the cart page, line totals, cart total, and item counts update while typing;
the quantity is saved to the server shortly after editing. The Update button
remains available as a regular form fallback.

Checkout validates delivery details, checks stock inside a database
transaction, and stores an order summary in the placing session. Replaying a
checkout submission uses its unique token to avoid creating a second order.
Payment details are not collected.

## Design decisions and limitations

- Prices are stored as integer cents; totals and available stock are checked
  from the database, not trusted from browser input.
- Cart state is held in server-side sessions. Checkout uses a database
  transaction and a unique token to avoid duplicate orders on replay.
- Order summaries are available to the placing session; signed-in users also
  have account-scoped order history.
- Accounts store a unique email, securely hashed password, and delivery
  profile. Checkout requires sign-in, and registered users can view their order
  history. Email verification and password reset are not included.
- There is no payment processing, admin tools, or production
  operations/monitoring. This is a learning/demo MVP, not a production shop.

The app also enables Helmet security headers, limits URL-encoded POST bodies to
10 KB, rate-limits POST requests, and uses friendly error pages without sending
stack traces to visitors.

## Free test deployment

The Render Blueprint uses a free web service and TiDB Cloud Starter has a free
monthly allowance. This can stay at $0 only while usage remains within both
providers' current limits. Render free services sleep after 15 minutes without
traffic and may take about a minute to wake; they are intended for testing and
hobby projects, not production. See the [Render free plan
limits](https://render.com/docs/free) and [TiDB Cloud
pricing](https://www.pingcap.com/pricing/) before creating resources. TiDB
charges for usage beyond its free allowance, so review its usage and spend
controls.

1. In TiDB Cloud, create a **Starter** MySQL-compatible instance and a database
   for ShopEase. Create database credentials and configure network access for
   your setup machine and the Render service.
2. In Render, choose **New → Blueprint**, connect the ShopEase repository, and
   deploy `render.yaml`. It creates a free Node web service, generates
   `SESSION_SECRET`, and asks for `DATABASE_URL`.
3. Add the TiDB connection URL as Render's `DATABASE_URL` secret and keep
   `DB_SSL=true`. Do not put credentials in Git or chat.
4. Initialize the database from a trusted local machine: set `DATABASE_URL` to
   the TiDB URL and `DB_SSL=true` in the local environment, then run
   `npm run db:setup`. This creates the tables and inserts the sample products;
   the app does not seed a new database automatically. For an existing
   deployment database, rerun setup to apply the account migration before
   deploying the updated source.
5. Open the Render URL. Confirm `/health` returns `{"status":"ok"}` and the
   product catalogue loads. Register using fictional details, test cart and
   checkout, then confirm the order summary, stock update, and account order
   history. Check Render logs for errors.

The deployment is verified only after the public flow and logs are checked.
Use disposable test data; the checkout stores customer details in the hosted
database, and the sample app has no payment processing or production-grade
operations.

## Verification

Run the automated route and hardening tests with `npm test`. For database
transaction coverage, configure `TEST_DATABASE_URL` to a separate local
database ending in `_test` and run `npm run test:db`. Never point automated
tests at the hosted database.

For a manual end-to-end test, use the local app and test database:

1. Browse products, open a detail page, add a chosen quantity, and confirm the
   cart count changes without leaving the page.
2. Change a cart quantity and confirm line totals and the order total update
   immediately; refresh or go back and confirm the saved values remain current.
3. Create an account with fictional details and confirm those details prefill
   checkout. Sign out and confirm checkout asks for sign-in.
4. Submit invalid checkout details and confirm validation messages.
5. Place an order using fictional details. Confirm the order summary, total,
   reduced stock, empty cart, and the order in account history.
6. Replay the same checkout token and confirm only one order exists. Confirm a
   different account cannot view the order.

The public smoke checks are read-only. Do not submit a live checkout unless you
intend to create a persistent order record; the app does not process payments.

