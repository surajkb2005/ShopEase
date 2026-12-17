# ShopEase Build Plan and Progress

This is the single source of truth for phase scope, progress, and test results. It
is based on the supplied **E-Commerce Cart & Checkout MVP Build Guide**.

## Project scope

- **Stack:** Node.js 24, Express 5, EJS, MySQL (`mysql2`), server-side sessions.
- **Goal:** A product catalogue, persistent shopping cart, user accounts,
  checkout, and an order summary.
- **Not included:** Payments, admin tools, search, or coupons.
- **Current state:** Local cart updates and account/checkout flows are
  implemented and tested. The public Render app passes read-only checks for the
  home page, health endpoint, product detail, and cart. Live checkout and
  deployment-log checks remain unverified.

## Application structure

```text
src/
  app.js
  server.js
  config.js
  db/
    migrations.js
    pool.js
    schema.sql
    seed.js
  routes/
    account.js
    products.js
    cart.js
    checkout.js
    orders.js
  services/
    userService.js
    productService.js
    cartService.js
    orderService.js
  middleware/
    currentUser.js
    session.js
    csrf.js
  validators/
    account.js
    checkout.js
    cart.js
  views/
    account/
    cart/
    checkout/
    errors/
    orders/
    partials/
    products/
  public/
    css/
    js/
    images/
tests/
README.md
BUILD_PROGRESS.md
```

Routes should handle HTTP concerns; services should contain application logic
and database operations. Views are rendered with EJS; static styles, scripts,
and product illustrations are served from `src/public/`.

## Phase checklist

Phases 0–6 are **Complete locally**. Read-only live checks pass for the home
page, health endpoint, product detail, and cart; live checkout and log review
remain pending. Phase 8 documentation is complete; automated tests pass.

| Phase | Goal and planned work | What/how to test | Acceptance criteria | Status |
| --- | --- | --- | --- | --- |
| 0. Setup | Initialize the project, npm scripts, environment example, ignore rules, dependency set, and minimal Express app. | Run `npm run dev`; request `/` and `/health`; run `npm audit`. | Home page and health endpoint respond successfully; required scripts and config template exist. | Complete |
| 1. Deploy skeleton | Configure the app for Render's proxy and add a Blueprint for a free Node web service with health check and generated session secret. Deploy the Blueprint from the connected GitHub repository. | After deployment, open the public URL; confirm `/` shows the ShopEase page and `/health` returns HTTP 200 with `{"status":"ok"}`. | Public skeleton URL works over HTTPS. | Deployment pending |
| 2. Products | Create/seed the schema and catalogue; implement product list and details, stock status, and friendly not-found behavior. | Run `npm test`; run `npm run db:setup` twice, then browse `/` and `/products/:id`; try unknown and non-numeric IDs. | Seed is repeatable and products are browsable locally and on the deployed app. | Local complete; live pending |
| 3. Cart | Add persistent MySQL-backed sessions, CSRF protection, and add/set-quantity/remove cart actions with validation. | `npm test`; add a product, add it again, update quantity, remove it, submit invalid quantities, refresh, and restart the server to check persistence. | Cart actions work and the cart survives refresh and server restart. | Local complete; live pending |
| 4. Dynamic totals | Calculate prices and totals from current database product data; add JSON cart updates and progressive enhancement. | Run `npm test`; in a browser change a cart quantity and verify line total, grand total, and counts update without navigation; refresh to compare. | Totals update without reload and remain correct after refresh. | Local complete; live pending |
| 5. Checkout and order summary | Validate customer details; place orders transactionally; guard stock; handle repeated checkout tokens; show the order only to its placing session. | Run `npm test`; against a separate local test database test empty-cart redirect, invalid form, successful checkout, correct order details, stock reduction/rollback, concurrent repeated token, and session-only access. | A valid purchase creates one correct order and updates stock safely. | Local complete; live pending |
| 6. Hardening and tests | Add security middleware, request limits, friendly error pages, and automated tests against a separate test database. | Run `npm test`; optionally set `TEST_DATABASE_URL` to a separate local `*_test` database and run `npm run test:db`. | Automated tests pass; errors do not expose stack traces; database tests use isolated local data. | Local complete; live pending |
| 7. Final deployment check | Initialize the hosted database and verify the deployed flow and logs using fictional customer details. | Open `/health` and `/`; test product, cart, checkout, order summary, stock update, session-only access, and Render logs. | Public app works end-to-end without unexpected errors. | Read-only checks passed; checkout and logs unverified |
| 8. README and submission | Complete setup, configuration, test, design-decision, limitation, and submission documentation. | Follow README instructions from a fresh clone; run the documented test commands. | Repository documentation is usable by a reviewer; final checklist is complete. | Documentation complete; tests passed |

## Phase update log

### Phase 0 — Complete
- Updated: Added the CommonJS Express skeleton, npm scripts/dependencies,
  `.env.example`, `.gitignore`, and Node 24 version marker. Added a `mysql2`
  override after the initial install audit reported vulnerable nested versions.
- Tested: `npm run dev`; `GET /` returned 200 with the ShopEase greeting;
  `GET /health` returned 200 with `{"status":"ok"}`; `npm audit` reported zero
  vulnerabilities; `.env` is ignored by Git.
- Follow-up: The project targets Node 24, but this machine currently runs Node
  22.20.0. The smoke test passed on Node 22; validate with Node 24 before
  deployment. Database and cloud setup remain for later phases.

### Phase 1 — Deployment configuration ready; live deploy pending
- Updated: Enabled one-hop proxy trust in Express; added `render.yaml` with
  `npm ci`, `npm start`, `/health`, production mode, and a generated session
  secret. Pinned Node 24 configuration to `24.24.0` and documented the short
  Render Blueprint setup in the README.
- Tested: `npm ci` passed; `npm audit` reports zero vulnerabilities; local
  `npm start` served `/` and `/health` successfully on a Render-style `PORT`;
  Express proxy trust is set to one hop; lockfile engine metadata matches.
- Follow-up: The live service cannot be created until these changes are
  committed/pushed and the Blueprint is deployed from the Render account. Then
  verify the public home page and `/health`. Local runtime is Node 22.20.0, not
  the configured Node 24.24.0.

### Phase 2 — Local product flow complete; live verification pending
- Updated: Added the products schema, repeatable 8-product seed, MySQL pool,
  product queries, EJS catalogue/detail/404 pages, responsive styling, and
  local product illustrations. Added basic product route tests and local/Render
  database setup notes. Local loopback MySQL can retrieve its authentication
  key when TLS is disabled; this option is not enabled for remote hosts.
- Tested: `npm test` passes (5 tests); all JavaScript files pass `node --check`;
  `npm audit` reports zero vulnerabilities. `npm run db:setup` succeeded twice
  and reported 8 products each time. Local HTTP checks passed for the product
  list, product detail, static image, health endpoint, unknown product 404, and
  non-numeric ID 404. `.env` remains ignored by Git.
- Follow-up: Local verification is complete. The public Render deployment
  still needs the Phase 1 changes pushed and the service configured with the
  hosted database before product pages can be verified live.

### Phase 3 — Local cart complete; live verification pending
- Updated: Added MySQL-backed Express sessions with secure cookie settings,
  CSRF tokens, cart quantity/count handling, stock-aware add/update/remove
  actions, and the cart page. Product detail now has a working add-to-cart
  form. The app waits for the MySQL session table to initialize before
  listening.
- Tested: `npm test` passes (10 tests); `npm audit` reports zero
  vulnerabilities. Local MySQL session integration verified add/update/remove,
  CSRF enforcement, and cart persistence across an application restart.
- Follow-up: Live deployment still requires the pending Render changes to be
  pushed and the service configured with its hosted database.

### Phase 4 — Local dynamic totals complete; live verification pending
- Updated: The quantity-update route now returns the current cart items, total,
  and item count as JSON when requested. Added an external cart script that
  updates line totals, grand total, and header/cart counts without reloading;
  regular form submission remains the fallback.
- Tested: `npm test` passes (13 tests); `npm audit` reports zero
  vulnerabilities. Browser testing against local MySQL changed quantity from
  2 to 3: totals/counts updated with no main-frame navigation, then the cart
  item was removed successfully.
- Follow-up: Live deployment verification is pending the Render deployment.

### Phase 5 — Local checkout and order summary complete; live verification pending
- Updated: Added order and order-item schema, customer validation, checkout
  preview/form, transactional order service with stock locking and rollback,
  checkout-token idempotency, and an order summary restricted to its placing
  session. The seed script now executes each schema statement independently.
- Tested: `npm test` passes (18 tests); `npm audit` reports zero
  vulnerabilities. On isolated `shop_test`, seed succeeded; transactional
  order creation stored snapshots and decremented stock once; concurrent
  submissions with one token created one order; insufficient stock rolled the
  transaction back. HTTP tests verified form submission, summary privacy,
  repeated submission, stock, and empty cart.
- Follow-up: Live deployment verification remains pending the Render deploy.

### Phase 6 — Local hardening and tests complete; live verification pending
- Updated: Enabled Helmet security headers, bounded URL-encoded request bodies,
  limited POST requests, and added friendly 400, 413, 429, and 404 pages. Added
  hardening tests and an opt-in MySQL integration test guarded to a local
  `*_test` database.
- Tested: `npm test` passes (23 tests); `npm run test:db` passes against local
  `shop_test` (order creation, replay/concurrency, stock reduction, and rollback);
  JavaScript syntax and `git diff --check` pass; `npm audit` reports zero
  vulnerabilities.
- Follow-up: Public deployment verification remains pending the Render deploy.

### Phase 7 — Public read-only checks passed; checkout and logs unverified
- Updated: Documented the free-tier Render and TiDB setup path, hosted schema
  initialization, safe fictional-data test flow, and free-tier limitations in
  the README.
- Tested: The live home page, `/health`, a product detail page, and the empty
  cart loaded successfully. The homepage catalogue confirms the app can read
  product data. No live checkout was submitted and Render logs were not
  inspected.
- Follow-up: Verify checkout using authorized fictional data and inspect
  Render logs; a live order writes customer and order data.

### Phase 8 — README and submission documentation
- Updated: Documented the implemented stack, actual source layout, local setup,
  test commands, design decisions, limitations, live demo, and safe verification
  instructions.
- Tested: `npm test` passes (29 passed; the optional database test is skipped
  by default); `npm audit` reports zero vulnerabilities; `git diff --check`
  passes.
- Follow-up: The live checkout remains untested to avoid creating an order with
  customer data on the public database.

### Cart and account follow-up — Local implementation
- Updated: Cart totals now update as quantity fields change and changes save in
  sequence. Product add-to-cart confirms the chosen amount without navigating
  away. Added account registration/sign-in/out, saved contact and delivery
  details, login-required checkout, and per-account order history. Passwords
  are scrypt-hashed; no email verification or password reset is included.
- Tested: `npm test` passes; `npm run test:db` passes against isolated local
  `shop_test`; browser checks confirmed immediate cart totals, persisted values
  after reload/back, and adding a chosen quantity without leaving the product
  page.
- Follow-up: Run `npm run db:setup` against any existing deployment database
  before deploying these changes. Public account/checkout flows are not yet
  deployed or tested.

For each completed phase, add one concise entry in this format:

```text
### Phase N — Complete
- Updated: brief list of user-visible changes/files.
- Tested: commands or manual steps and pass/fail result.
- Follow-up: remaining issue, or "None".
```

## External setup and safety notes

- Do not commit `.env`, credentials, or database secrets; use `.env.example` for
  variable names only.
- Use a separate test database. Do not run tests or seed scripts against live
  data unless the user explicitly authorizes that operation.
- The GitHub `origin` remote is connected; commit/push is done only after the
  user reviews and approves the phase.
- Render Blueprint deployment requires the connected GitHub changes and
  verification from the Render account.
- Commit only after the user reviews and approves the phase.

