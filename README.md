# ShopEase

ShopEase is planned as a small e-commerce MVP with a product catalogue,
shopping cart, checkout, and order summary. Payments and user accounts are
outside the current scope.

## Project status

**Phases 0–6 are complete locally.** Products, session-backed cart, checkout,
order summaries, and basic request hardening are available with local MySQL.
Live deployment verification is pending.

The phase-by-phase scope, progress, and testing instructions are maintained in
[BUILD_PROGRESS.md](./BUILD_PROGRESS.md).

## Planned stack

- Node.js 24 and Express 5
- EJS, plain CSS, and vanilla JavaScript
- MySQL with `mysql2`
- Server-side sessions
- `node:test` and Supertest
- Render hosting and TiDB Cloud database, subject to user confirmation

## Local setup

Use Node.js 24 or newer (`.nvmrc` specifies 24.24.0). Product prices are
stored as integer cents and displayed in USD.

```powershell
npm install
Copy-Item .env.example .env
mysql -u root -p -e "CREATE DATABASE shop;"
npm run db:setup
npm run dev
```

Set `DATABASE_URL` in `.env` to a MySQL account that can access the `shop`
database, and replace the `SESSION_SECRET` placeholder with a random private
value. Keep credentials out of Git. For local MySQL, set `DB_SSL=false`; set it
to `true` for the hosted TiDB connection.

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
transaction rollback, then removes its temporary records.

On the cart page, change the quantity and move focus away from the field. The
line total, cart total, and item counts update without a page reload. The
Update button remains available as a regular form fallback.

Checkout validates delivery details, checks stock inside a database
transaction, and stores an order summary in the placing session. Replaying a
checkout submission uses its unique token to avoid creating a second order.
Payment details are not collected.

The app also enables Helmet security headers, limits URL-encoded POST bodies to
10 KB, rate-limits POST requests, and uses friendly error pages without sending
stack traces to visitors.

## Deploy the skeleton to Render

After the deployment changes are pushed to GitHub:

1. In Render, choose **New → Blueprint** and connect the ShopEase repository.
2. Deploy the `render.yaml` Blueprint. It creates a free Node web service,
   generates `SESSION_SECRET`, and asks for `DATABASE_URL`.
3. Use your TiDB connection URL and keep `DB_SSL=true`.
4. Open the service URL. Confirm `/` shows the ShopEase products and `/health`
   returns `{"status":"ok"}`.

The public deployment is complete only after both URLs respond successfully.

## Planned test flow

The main manual flow is:

1. Browse products and open a product detail page.
2. Add items to the cart; change a quantity and remove an item.
3. Confirm totals and cart contents.
4. Go to checkout, submit invalid details, and confirm errors while entered
   values remain in the form.
5. Place an order with valid test details.
6. Confirm the summary, total, delivery details, reduced stock, and empty cart.
7. Replay the same checkout submission and confirm it does not create another
   order. Open the order URL in another session and confirm access is denied.

Automated and transaction tests must use a separate test database, never live
data.

