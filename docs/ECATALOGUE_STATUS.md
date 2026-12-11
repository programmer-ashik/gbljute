# E-Catalogue stabilization status — 2026-12-11

The E-Catalogue remains **partly verified and not production-ready**. This pass fixed build-output interference and a PDF pagination bug. No production database connection, migration, seed, or data modification was made. No other planned feature was started.

## Next.js production build

**Root cause found:** an existing `next dev -p 3000` process (PID 5840 when inspected) was running from `gbljute_front` and writing to `.next` while `next build` used the same directory. The concurrent writes explain the intermittent missing `/_document` and `/_not-found` build artifacts; the dev server returned HTTP 500 during the collision. Production builds now use `.next-prod`; development keeps `.next`. `next start` uses the production directory. The production output directory is ignored by Git and its generated TypeScript declarations are included in `tsconfig.json`. Next also rewrote its generated `next-env.d.ts` reference to `.next-prod`; the application TypeScript check passed.

Three **sequential production builds after the fix passed**. Each listed `/catalogue`, `/catalogue/book`, and `/catalogue/variants/[sku]`. One production build had passed before the fix, but that did not establish stability. The running dev server was left untouched.

## Isolated MongoDB integration

The existing `phase1.integration.mjs` test starts a private `mongod` in a new temporary directory and connects only to a loopback fixture database. `MONGOD_BIN` is unset, and no executable was found in the local Homebrew, `/usr/local`, user cache, or Downloads paths checked. The integration test therefore **could not run**. The configured production database was not used.

## PDF and QR

A PDFKit footer at y=795 exceeded the printable area and silently added pages. It now sits at y=775 and resets the body cursor after each new page. A fixture-backed stream test passed for full, category, and SKU PDFs, checking PDF headers, expected page counts, embedded QR image, and a product image. Backend build and all seven targeted tests passed (five Phase 1, QR, and PDF). This structural test does **not** establish visual print quality, font rendering on paper, or performance for a large live catalogue.

QR SVG generation passed its existing unit test. With `APP_PUBLIC_URL=https://catalogue.example.test`, generated catalogue and PDF QR destinations used that HTTPS host and contained no localhost URL. Category and SKU destinations depend on MongoDB publication queries and await isolated integration testing. Mobile camera scannability remains untested.

## Browser smoke checks

A disposable loopback API fixture supplied two published products; it was stopped after testing. The built Next.js site returned HTTP 200 and rendered expected fixture content for `/catalogue`, rugs category, search, empty seagrass decor category, book view, and a SKU detail URL. Headless Chrome desktop screenshot was inspected. True 390 px Chrome device emulation showed no horizontal overflow on catalogue, book, or SKU pages; the catalogue screenshot was inspected. A plain `--window-size=390` Chrome screenshot was misleading because headless Chrome kept a 500 px viewport; the check was repeated with device metrics override.

These are smoke checks against a fixture, not live MongoDB end-to-end tests. Filter interactions, admin preview links, PDF downloads through Express, QR navigation by camera, and real product images remain unverified in a browser. `VITE_PUBLIC_SITE_URL` must be set for admin public preview links; `APP_PUBLIC_URL` must be set to the deployed HTTPS site before issuing QR print assets.

## Routes under test

- `GET /api/v1/catalogue`
- `GET /api/v1/catalogue/variants/:sku`
- `GET /api/v1/catalogue/pdf?category=<slug>`
- `GET /api/v1/catalogue/variants/:sku/spec-sheet`
- `GET /api/v1/catalogue/qr.svg?target=catalogue|category|product|pdf`

The public catalogue query uses no-store responses and omits price and factory-cost fields. Canonical family seeding remains unapplied to production, as requested.
