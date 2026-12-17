# ShopEase

ShopEase is planned as a small e-commerce MVP with a product catalogue,
shopping cart, checkout, and order summary. Payments and user accounts are
outside the current scope.

## Project status

**Phase 0 complete.** The local Express skeleton is ready. Product, cart,
checkout, database schema, and deployment phases have not started.

The phase-by-phase scope, progress, and testing instructions are maintained in
[BUILD_PROGRESS.md](./BUILD_PROGRESS.md).

## Planned stack

- Node.js 24 and Express 5
- EJS, plain CSS, and vanilla JavaScript
- MySQL with `mysql2`
- Server-side sessions
- `node:test` and Supertest
- Render hosting and TiDB Cloud database, subject to user confirmation

## Setup and tests

Use Node.js 24 or newer (`.nvmrc` specifies 24).

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

The current skeleton does not connect to a database yet; database settings in
`.env.example` will be used in later phases.

In another PowerShell window, check the two Phase 0 endpoints:

```powershell
Invoke-WebRequest http://localhost:3000
Invoke-RestMethod http://localhost:3000/health
```

The home page should return HTTP 200 and show “Hello from ShopEase”. The health
endpoint should return `{"status":"ok"}` with HTTP 200. Run `npm audit` to check
the installed dependencies. Automated feature tests will be added in later
phases.

## Deploy the skeleton to Render

After the Phase 1 changes are pushed to GitHub:

1. In Render, choose **New → Blueprint** and connect the ShopEase repository.
2. Deploy the `render.yaml` Blueprint. It creates a free Node web service and
   generates `SESSION_SECRET` automatically.
3. Open the service URL. Confirm `/` shows the ShopEase page and `/health`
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

