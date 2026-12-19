# GBL Jute Backend

Express + TypeScript + MongoDB API for the GBL Jute store. The app uses ES modules, a Route → Controller → Service → Repository → Model layout, Zod validation, JWT auth, and Winston logging.

## Requirements

- Node.js 20+
- MongoDB (local or Atlas)
- Redis (optional; the API starts without it)
- SMTP credentials for email

## Setup

```bash
cp .env.example .env
npm install
npm run dev
```

Production:

```bash
npm run build
npm start
```

Typecheck: `npm run typecheck`

## Environment

Copy `.env.example` to `.env` and set at least:

- `MONGODB_URI`
- `JWT_SECRET` and `JWT_REFRESH_SECRET` (16+ characters)
- `CORS_ORIGIN`
- SMTP fields and `ADMIN_EMAIL` for cron emails

MongoDB transactions (checkout and stock adjustments) need a replica set or Atlas.

## API

Base URL: `http://127.0.0.1:5003/api/v1`
Health: `GET /health`

Send `Authorization: Bearer <accessToken>` on protected routes.

### Auth

| Method | Path | Auth |
| --- | --- | --- |
| POST | `/users/register` | public |
| POST | `/users/login` | public |
| POST | `/users/refresh` | public (`refreshToken` body) |
| GET/PATCH | `/users/me` | user |
| GET/PATCH/DELETE | `/users/:id` | admin |

Login returns `accessToken`, `refreshToken`, and `token` (same as access).

### Catalog

| Method | Path | Auth |
| --- | --- | --- |
| GET | `/categories`, `/categories/tree`, `/categories/:id` | public |
| POST/PATCH/DELETE | `/categories` | admin |
| GET | `/products` | public (`page`, `limit`, `category`, `search`, `minPrice`, `maxPrice`) |
| GET | `/products/:id` | public |
| POST/PATCH/DELETE | `/products` | admin |

Products and categories include EN/ES `translations`. Variants have size, color, stock, price, and SKU.

Product create/update saves source and manually supplied locale values first. The saved
`translationPending` flag is the durable queue: an immediate background attempt and
the minute cron fill ES/NL/DE/AR fields. Failed or rate-limited locales remain empty
and pending for retry; storefront reads fall back to English until they succeed.
Use `npm run migrate:product-translations` for a read-only preview and
`npm run migrate:product-translations -- --apply` to queue existing products,
including old English-mirrored locale values, for the same background worker.

### Cart, orders, reviews, wishlist

| Method | Path | Auth |
| --- | --- | --- |
| GET/DELETE | `/cart` | user |
| POST | `/cart/items` | user |
| PATCH/DELETE | `/cart/items/:sku` | user |
| GET/POST | `/orders` | user |
| GET | `/orders/:id` | user |
| GET | `/reviews?productId=` | public |
| POST/PATCH/DELETE | `/reviews` | user |
| GET | `/wishlist` | user |
| GET | `/wishlist/products/:productId` | user (check) |
| POST/DELETE | `/wishlist/products` | user |

Checkout creates the order, decrements variant stock, writes stock history, and clears the cart in one transaction, then sends an order confirmation email.

### Admin

All `/admin/*` routes require `authorize("admin")`.

- `GET /admin/dashboard` — counts, paid revenue, recent orders
- Order status and payment updates
- Stock adjust + history
- Abandoned cart list and process

GDPR unsubscribe: `GET /notifications/unsubscribe?token=`

## Cron

- Abandoned cart: every hour — 6h first reminder, 24h second reminder, notification logs
- Low stock: daily 09:00 — variants with stock &lt; 5 emailed to `ADMIN_EMAIL`

## Security

- Helmet, CORS, JWT access + refresh tokens, role checks
- Zod validation, request sanitization (strips `$` / dotted keys)
- Rate limits (API + stricter auth routes)
- Central `ApiError` handler

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Watch mode (`tsx`) |
| `npm run build` | Compile to `dist/` |
| `npm start` | Run compiled server |
| `npm run typecheck` | `tsc --noEmit` |
