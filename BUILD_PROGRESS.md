# ShopEase Build Plan and Progress

This is the single source of truth for phase scope, progress, and test results. It
is based on the supplied **E-Commerce Cart & Checkout MVP Build Guide**.

## Project scope

- **Stack:** Node.js 24, Express 5, EJS, MySQL (`mysql2`), server-side sessions.
- **Goal:** A product catalogue, persistent shopping cart, server-calculated
  totals, checkout, and an order summary.
- **Not included:** Payments, user accounts, admin tools, search, or coupons.
- **Current state:** Phase 0 skeleton is implemented. Product, cart, checkout,
  database schema, and deployment work have not started.

## Proposed application structure

```text
src/
  app.js
  server.js
  config.js
  db/
    pool.js
    schema.sql
    seed.js
  routes/
    products.js
    cart.js
    checkout.js
    orders.js
  services/
    productService.js
    cartService.js
    orderService.js
  middleware/
    session.js
    csrf.js
    errors.js
  validators/
    checkout.js
    cart.js
  views/
    layouts and page templates
  public/
    css/
    js/
    images/
tests/
README.md
BUILD_PROGRESS.md
```

Routes should handle HTTP concerns; services should contain application logic
and database operations. The exact files can be adjusted when their phase begins
if the implementation requires it.

## Phase checklist

Phase 0 is **Complete**; Phases 1–8 are **Not started**. Work on the next phase
begins only after the user asks for it. After each phase, record a brief change
summary, the tests run and their results, and any remaining issue here. Stop at
that phase's acceptance criteria.

| Phase | Goal and planned work | What/how to test | Acceptance criteria | Status |
| --- | --- | --- | --- | --- |
| 0. Setup | Initialize the project, npm scripts, environment example, ignore rules, dependency set, and minimal Express app. | Run `npm run dev`; request `/` and `/health`; run `npm audit`. | Home page and health endpoint respond successfully; required scripts and config template exist. | Complete |
| 1. Deploy skeleton | Deploy the minimal app to Render and configure its environment and proxy settings. | Open the public URL and confirm the page loads over HTTPS. | Public skeleton URL works. | Not started |
| 2. Products | Create/seed the schema and catalogue; implement product list and details, stock status, and friendly not-found behavior. | Load the home page and product details; try an unknown and non-numeric product ID; verify seed can be run repeatedly. | Products are browsable locally and on the deployed app. | Not started |
| 3. Cart | Add persistent MySQL-backed sessions, CSRF protection, and add/set-quantity/remove cart actions with validation. | Add a product, add it again, update quantity, remove it, submit invalid quantities, refresh, and restart the server to check persistence. | Cart actions work and the cart survives refresh and server restart. | Not started |
| 4. Dynamic totals | Calculate prices and totals from current database product data; add JSON cart updates and progressive enhancement. | Change a quantity; compare the on-page total and item count with the total after a full refresh. | Totals update without reload and remain correct after refresh. | Not started |
| 5. Checkout and order summary | Validate customer details; place orders transactionally; guard stock; handle repeated checkout tokens; show the order only to its placing session. | Test empty-cart redirect, invalid form, successful checkout, correct order details, stock reduction, insufficient stock, and repeated token/double-submit behavior. | A valid purchase creates one correct order and updates stock safely. | Not started |
| 6. Hardening and tests | Add/verify security middleware, request limits, error pages, responsive/accessibility basics, and automated tests against a separate test database. | Run `npm test`; cover cart validation, totals, checkout validation, successful order, stock failure, and repeated token. Never use live data for tests. | Automated tests pass; errors do not expose stack traces. | Not started |
| 7. Final deployment check | Seed production data and verify the full deployed flow and logs. | In a private browser window and on a phone, complete a purchase flow; review deployment logs for errors. | A new visitor can complete the flow on the live URL. | Not started |
| 8. README and submission | Complete setup, configuration, test, design-decision, limitation, and submission documentation. | Follow README instructions from a fresh clone and replay its sample test flow. | Repository documentation is usable by a reviewer; final checklist is complete. | Not started |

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
- The GitHub `origin` remote is connected. The repository has no commits yet;
  nothing has been committed or pushed.
- TiDB/Render setup and deployment require user confirmation.
- Commit only after the user reviews and approves the phase.

