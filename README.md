# ShopEase

ShopEase is planned as a small e-commerce MVP with a product catalogue,
shopping cart, checkout, and order summary. Payments and user accounts are
outside the current scope.

## Project status

**Phase 2 local implementation is complete.** The product catalogue and detail
pages work with local MySQL. Live deployment verification is pending. Cart and
checkout phases have not started.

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
database. Keep credentials out of Git. For local MySQL, set `DB_SSL=false`; set
it to `true` for the hosted TiDB connection.

Check the product catalogue in a browser at `http://localhost:3000`. Test the
health endpoint and run the route tests with:

```powershell
Invoke-RestMethod http://localhost:3000/health
npm test
```

Seed setup is safe to repeat: it creates the schema if missing and leaves
existing products unchanged.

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

Once implemented, the main manual flow will be:

1. Browse products and open a product detail page.
2. Add items to the cart; change a quantity and remove an item.
3. Confirm totals and cart contents.
4. Submit invalid checkout details and confirm validation messages.
5. Place an order with valid test details.
6. Confirm the order summary, stock change, and empty cart.

Automated tests must use a separate test database, never live data.

