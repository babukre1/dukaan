# DukaanFlow

DukaanFlow is a multi-tenant SaaS foundation for small shops. Platform administrators use the React portal in `admin/`; shop owners use the Expo application in `mobile/`; both share the Express API in `server/`.

Phases 1-5 implement the project foundation, authentication, shop administration, subscriptions, customer debt management, and inventory management. Sales remain deferred to Phase 6.

## Architecture

- React + TypeScript admin portal
- Expo SDK 58 + React Native owner app
- Node.js + Express + strict TypeScript modular monolith
- PostgreSQL with a Prisma schema and SQL migrations
- Shared-schema multi-tenancy: every shop-owned record is scoped by the authenticated membership
- Short-lived JWT access tokens and rotating opaque refresh tokens
- Argon2id password hashing; existing bcrypt hashes remain verifiable for migration compatibility
- Zod validation, Pino request logging, Helmet, CORS, and centralized errors

```text
Commercial-App/
├── admin/                  React admin portal
├── mobile/                 Expo owner application
├── server/
│   ├── prisma/             schema, migrations, and seed
│   └── src/
│       ├── config/         environment and PostgreSQL pool
│       ├── middleware/     auth, authorization, validation, errors
│       ├── modules/        auth, shops, subscriptions
│       └── shared/         reusable domain utilities
├── docker-compose.yml      optional local PostgreSQL
└── package.json            workspace commands
```

## Initial setup

Install dependencies from the repository root:

```bash
npm install
```

Copy `server/.env.example` to `server/.env`. For Neon, use the pooled URL as `DATABASE_URL` and the non-pooler URL as `DIRECT_URL`. Both URLs should include TLS, normally `sslmode=require`. Never commit `.env`.

Required production settings:

- `DATABASE_URL`
- `DIRECT_URL` for migrations
- `ACCESS_TOKEN_SECRET` with at least 32 random characters
- `CORS_ORIGIN`, as a comma-separated allowlist
- `COOKIE_SECURE=true` when served over HTTPS

The mobile app reads `EXPO_PUBLIC_API_URL`. Example:

```powershell
$env:EXPO_PUBLIC_API_URL="http://192.168.1.10:4000/api/v1"
npm run dev:mobile
```

Use the development machine's LAN address rather than `localhost` when testing on a physical phone.

## Database

For local PostgreSQL:

```bash
npm run db:up
```

For local development, set both database URLs to:

```text
postgresql://dukaanflow:dukaanflow_dev@localhost:5432/dukaanflow
```

Apply migrations and seed the four plans:

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

Seeded plans are Weekly Trial (7 days), Monthly Trial (one calendar month), Monthly, and Yearly. Paid prices are deliberately `0` placeholders until an administrator configures real prices.

### First administrator

Before seeding, set these only in `server/.env`:

```text
BOOTSTRAP_ADMIN_NAME=Platform Admin
BOOTSTRAP_ADMIN_PHONE=+252610000000
BOOTSTRAP_ADMIN_PASSWORD=A-strong-temporary-password1
```

`npm run db:seed` is safe to repeat and will not duplicate the administrator. The initial administrator must change the temporary password on first login. Remove the bootstrap password from the environment afterward.

## Development

Run each application in a separate terminal:

```bash
npm run dev:server
npm run dev:admin
npm run dev:mobile
```

The API health check is `GET http://localhost:4000/api/v1/health`; it reports success only after PostgreSQL responds.

## Local and production environments

Local development uses these defaults:

- Admin: `http://localhost:5173`
- API: `http://localhost:4000/api/v1`
- Expo web: `http://localhost:8081`
- Cookies are not marked `Secure`

Production uses:

- Admin: `https://dukaanadmin.abubakr.so`
- API: `https://dukaanapi.abubakr.so/api/v1`
- Cookies are marked `Secure`
- CORS allows `https://dukaanadmin.abubakr.so`

Create two Vercel projects from the same repository:

1. Backend project: set **Root Directory** to `server`, use the **Express** framework preset, and attach `dukaanapi.abubakr.so`.
2. Admin project: set **Root Directory** to `admin`, use the **Vite** framework preset, and attach `dukaanadmin.abubakr.so`.

Set these variables on the backend Vercel project for the Production environment:

```text
NODE_ENV=production
DATABASE_URL=<pooled production PostgreSQL URL>
DIRECT_URL=<direct production PostgreSQL URL>
ACCESS_TOKEN_SECRET=<at least 32 cryptographically random characters>
CORS_ORIGIN=https://dukaanadmin.abubakr.so
COOKIE_SECURE=true
```

The backend's `vercel.json` explicitly installs development dependencies during the build, so TypeScript and `@types/node` remain available even when `NODE_ENV=production`. Do not configure an Output Directory for the Express project.

The admin production API URL defaults to `https://dukaanapi.abubakr.so/api/v1`. You can override it by setting this variable on the admin Vercel project:

```text
VITE_API_URL=https://dukaanapi.abubakr.so/api/v1
```

Vercel runs the checked-in SQL migrations through the checksum-verified deployment runner and then executes the idempotent plan seed before compiling the server. Production must provide `DIRECT_URL` so migrations use Neon's direct connection rather than its transaction pooler. Local developers can continue using Prisma's `migrate deploy` command.

## Authentication and tenant isolation

- Login identities use globally unique normalized international phone numbers.
- No email, SMS, OTP, Twilio, or external identity provider is used.
- The API derives an owner's shop from the active membership in the access token context; owner requests never select an arbitrary `shopId`.
- Refresh tokens are stored only as SHA-256 hashes, rotate on every refresh, and are revoked as a family when reuse is detected.
- Admin browser refresh tokens use HttpOnly, SameSite cookies. Mobile refresh tokens use Expo SecureStore.
- Suspended and inactive shops are blocked regardless of subscription.
- An expired subscription gives read-only access. Pending or cancelled subscriptions restrict business writes.

## Subscription lifecycle

Administrators can activate, renew, extend, and cancel manually. Mutations lock the shop row, write the subscription and event in one transaction, and accept idempotency keys. The effective status is computed at request time using the exclusive boundary `startsAt <= now < expiresAt`.

Calendar policy: days add UTC calendar days; months and years preserve the day when possible and clamp to the destination month's last day. Early renewal starts from the existing expiration so remaining paid time is preserved. Expired renewal starts now.

Each shop receives one introductory trial by default. A repeated trial requires an explicit override and reason, which is stored in event history.

## Main API endpoints

Authentication:

- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`
- `POST /api/v1/auth/change-password`

Admin shops and owners:

- `GET /api/v1/admin/dashboard`
- `GET|POST /api/v1/admin/shops`
- `GET|PATCH /api/v1/admin/shops/:id`
- `POST /api/v1/admin/shops/:id/status`
- `GET /api/v1/admin/owners`
- `POST /api/v1/admin/owners/:id/status`
- `POST /api/v1/admin/owners/:id/reset-password`

Subscriptions:

- `GET|POST /api/v1/admin/subscription-plans`
- `PATCH /api/v1/admin/subscription-plans/:id`
- `GET /api/v1/admin/subscriptions`
- `GET /api/v1/admin/subscriptions/expiring`
- `GET /api/v1/admin/shops/:shopId/subscription`
- `POST /api/v1/admin/shops/:shopId/subscription/{activate|renew|extend|cancel}`
- `GET /api/v1/admin/shops/:shopId/subscription/history`
- `GET /api/v1/shop/subscription`

Customers and debt:

- `GET|POST /api/v1/customers`
- `GET|PATCH|DELETE /api/v1/customers/:id`
- `POST /api/v1/customers/:id/debts/opening`
- `POST|GET /api/v1/customers/:id/debts`
- `GET /api/v1/customers/:id/statement`
- `POST /api/v1/customers/:id/payments`
- `POST /api/v1/debts/:id/reverse`
- `POST /api/v1/payments/:id/reverse`
- `GET /api/v1/debts/summary`

Products and inventory:

- `GET|POST /api/v1/categories`
- `PATCH|DELETE /api/v1/categories/:id`
- `GET|POST /api/v1/products`
- `GET|PATCH|DELETE /api/v1/products/:id`
- `GET /api/v1/products/:id/stock`
- `POST /api/v1/products/:id/stock/receive`
- `POST /api/v1/products/:id/stock/adjust`
- `GET /api/v1/products/:id/stock/movements`
- `GET /api/v1/inventory/summary`
- `GET /api/v1/inventory/low-stock`

Sales, receipts, and returns:

- `POST|GET /api/v1/sales`
- `GET /api/v1/sales/summary`
- `GET /api/v1/sales/:id`
- `GET /api/v1/sales/:id/receipt`
- `POST /api/v1/sales/:id/void`
- `POST|GET /api/v1/sales/:id/returns`

Creating a sale is one PostgreSQL transaction: the API locks a shop-scoped idempotency key, allocates the next sale number, calculates totals from stored product prices, conditionally deducts stock, appends stock movements, records an immediate payment, and creates the unpaid customer debt when applicable. Duplicate product lines are merged before validation and inventory rows are processed in a consistent order.

Sale item names, units, prices, and costs are snapshots, so later product edits do not change old receipts. Fully paid walk-in sales do not require a customer. Credit and partial-payment sales require a shop customer and append a `CREDIT_SALE` debt entry. Immediate sale payments are linked to the sale but are deliberately not treated as old-debt repayments.

Voids and returns preserve the original sale and use compensating stock and debt records. A paid void requires explicit confirmation that money was refunded. Returns allocate sale-level discounts deterministically, cap cumulative returned quantities and values, and require the owner to explicitly split the outcome between customer-debt reduction and an issued refund. Damaged or expired returned items can be recorded without restocking them.

Financial and stock mutations require an `Idempotency-Key` header. Debt and stock ledgers are append-only; cached balances are updated in the same PostgreSQL transaction. Repayments use a conditional update to prevent overpayment. Physical stock adjustments require the quantity originally shown to the user so concurrent changes return a conflict rather than being overwritten.

## Verification

```bash
npm run verify
```

Or run checks independently:

```bash
npm run build
npm run typecheck
npm run lint
npm run test:server
```

Database tests (sales, expenses, concurrency, tenant isolation and rate limits) run when `TEST_DATABASE_URL` points to a dedicated, migrated PostgreSQL database; without it they are skipped. GitHub Actions (`.github/workflows/ci.yml`) starts a PostgreSQL service, applies migrations and runs build, typecheck, lint and every test on each pull request and push to `main`.

To run the database tests locally against a throwaway database (never the production URL):

```powershell
$env:DATABASE_URL = "postgresql://dukaanflow:dukaanflow_dev@localhost:5432/dukaanflow_test"
$env:DIRECT_URL = $env:DATABASE_URL
$env:TEST_DATABASE_URL = $env:DATABASE_URL
npm run db:migrate:deploy --workspace=server
npm run test:server
```

Set these variables in the shell: `server/.env` never overrides variables that are already set, so this keeps the tests away from the database configured there.

## Monitoring

Errors are reported to [Sentry](https://sentry.io), organization `abubakar-r3i`, with one project per app. Reporting stays off wherever no DSN is set:

- **API (`dukaanflow-server`):** set `SENTRY_DSN` on the backend Vercel project (and in `server/.env` to report from your machine). Unhandled errors (HTTP 500) are reported. Request bodies, headers, cookies, query strings, SQL parameters and local variables are never collected.
- **Mobile app (`dukaanflow-mobile`):** the release, preview and production profiles in `eas.json` set `EXPO_PUBLIC_SENTRY_DSN`; for development put it in `mobile/.env.local`. Uncaught errors, screens that crash while rendering (caught by the root `ErrorBoundary` in `src/app/_layout.tsx`), and API 5xx responses are reported without the owner's personal data. Session replays mask all text and images.

EAS builds set `SENTRY_DISABLE_AUTO_UPLOAD=true` so they succeed without a Sentry token, but production stack traces then show minified code. To upload source maps, create an organization auth token in Sentry, add it as the EAS secret `SENTRY_AUTH_TOKEN`, and remove `SENTRY_DISABLE_AUTO_UPLOAD` from `eas.json`.

Login attempts are throttled in PostgreSQL (`rate_limit_buckets`), so the limit holds across every serverless instance: 10 attempts per IP address and 20 per phone number in 15 minutes.

## Privacy, terms and account deletion

The privacy policy, terms of service and account deletion instructions are static pages in `admin/public`, published with the admin portal at `/privacy`, `/terms` and `/account-deletion`. Use these addresses in the App Store and Google Play listings. Have them reviewed before launch, and update the date at the top of a page whenever it changes.

Owners ask for deletion in the app (**Settings → Delete account**, confirmed with their password) or by email. Requests appear on the admin **Dashboard**. **Erase shop data** permanently deletes the shop and every record in it, replaces the owner's name and phone number, disables their login and keeps a minimal record of the request. The privacy policy promises this within 30 days of the request.

- Owner: `GET|POST|DELETE /api/v1/shop/deletion-request` (POST body `{"password":"...","reason":"..."}`).
- Admin: `GET /api/v1/admin/deletion-requests?status=PENDING` and `POST /api/v1/admin/deletion-requests/:id/complete`.

`account-deletion.database.test.ts` fills a shop with every kind of record and fails if any table with a `shopId` column is left with rows after erasure, so a new shop-owned table must be added to the erase list in `account-deletion.service.ts`.

## Phase 6 and known limitations

Phase 6 provides paid, credit, and partial sales; inventory and debt integration; sale history; text receipts with native device sharing; voids; partial/full returns; and sales summaries. Receipts are intentionally text-based rather than PDF/printer documents. Refunds are owner-confirmed records and are not connected to cash drawers, mobile-money providers, or bank APIs. Debt remains an account-level balance, so ambiguous returns require an explicit debt-reduction/refund decision instead of automatic invoice allocation.

Suppliers, purchase orders, taxes, barcode scanning, unit conversion, multiple branches/warehouses, complex accounting, and payment-provider integrations remain out of scope.

## Operating expenses

Open **More → Expenses** or use **Add expense** on Home. Record rent, utilities, wages and other operating costs here. Record merchandise received in Inventory so product purchases are separate from operating expenses.

Apply the checked-in migration before releasing the mobile update. It initializes ten categories for existing shops and seeds new shops transactionally. No new environment variables are required. Archived categories remain attached to their historical expenses.

The authenticated owner API provides:

- `GET|POST /api/v1/expense-categories` and `PATCH|DELETE /api/v1/expense-categories/:id` (DELETE archives).
- `GET|POST /api/v1/expenses`, `GET|PATCH /api/v1/expenses/:id`, `POST /api/v1/expenses/:id/void`, and `GET /api/v1/expenses/:id/history`.
- `GET /api/v1/expenses/summary` and `GET /api/v1/expenses/by-category`. Filters include `from`, `to`, `categoryId`, `paymentMethod` and `search`. Lists accept `page`, `limit`, and `status`.

Create with `{"categoryId":"<uuid>","amount":"25.00","description":"Electricity bill","expenseDate":"2026-12-08","paymentMethod":"MOBILE_MONEY"}`. Responses include the saved record and its version in the standard API envelope. Send the current version on edits and voids, and an `Idempotency-Key` header on creates and voids. A void also requires a reason. The database stores before/after snapshots with decimal strings, actor and timestamp in the same transaction.

Expense reports use inclusive business dates in Africa/Mogadishu, a Monday-start week and calendar months. Voids are excluded from spending totals and currencies are reported separately. Net sales use the existing sale-date cohort, with returns applied to the original sale. Debt repayments are separate. Profit stays unavailable because historical sales do not snapshot currency and product costs can be missing.

Run `npm run test:server` with `TEST_DATABASE_URL` pointing to a dedicated, migrated PostgreSQL database to exercise expense persistence, audit history, retries, concurrency and tenant isolation.
