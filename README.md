# ShopEase

ShopEase is a small e-commerce MVP with a product catalogue, shopping cart,
user accounts, checkout, and order history. Payments are outside the current
scope.

## Live Demo
[Open ShopEase](https://shopease-ybdo.onrender.com/)

## Project status

The account-enabled app is deployed on Render at the live demo URL and is
configured to use the hosted TiDB Cloud MySQL-compatible database through
Render's `DATABASE_URL` setting with TLS enabled (`DB_SSL=true`). A read-only
check confirmed the deployed sign-in page loads. The hosted account-schema
migration and live registration, login, and checkout flow still need
end-to-end verification; do not submit real customer details or orders while
testing.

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

## Render and TiDB deployment

The app is hosted as a Render web service and uses TiDB Cloud as its
MySQL-compatible database. The Render service receives the database URL
through the private `DATABASE_URL` environment setting; `DB_SSL=true` enables
TLS. Credentials are not stored in this repository. The Render Blueprint uses
a free web service and TiDB Cloud Starter has a free monthly allowance. This
can stay at $0 only while usage remains within both providers' current limits.
Render free services sleep after 15 minutes without traffic and may take about
a minute to wake; they are intended for testing and hobby projects, not
production. See the [Render free plan
limits](https://render.com/docs/free) and [TiDB Cloud
pricing](https://www.pingcap.com/pricing/) before creating resources. TiDB
charges for usage beyond its free allowance, so review its usage and spend
controls.

### Hosted database setup

Before using accounts on a new or existing deployment, run `npm run db:setup`
from a trusted local machine with `DATABASE_URL` set to the Render service's
TiDB URL and `DB_SSL=true`. This creates or upgrades the schema, including the
account tables and order relationship, and inserts any missing sample
products. It does not replace existing products or orders. Never point this
command at a test or unintended database, and keep the URL private.

### Deployment verification

The deployed sign-in page has been checked with a read-only request. To verify
the complete deployed flow after the hosted database setup:

1. Confirm `/health` returns `{"status":"ok"}` and the product catalogue loads.
2. Register with fictional details, sign out, then sign in again to check that
   the account persists.
3. Test cart updates and checkout with fictional details; confirm the order
   appears in that account's order history.
4. Review Render logs for errors.

Do not use real customer details for testing. Checkout creates a persistent
order and stores delivery details in the hosted database; the app does not
process payments or provide production-grade operations.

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

