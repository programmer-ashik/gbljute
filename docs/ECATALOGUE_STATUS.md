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

## Six-item book and private pricing checkpoint — 2026-12-11

The live book view now flattens published product variants into six SKU cards per animated page. Cards show recorded product title, item code, SKU, variant title, size, and color where available. The book search uses the existing catalogue API's name/SKU search. A disposable eight-SKU fixture in headless Chrome showed six cards on page one, two on page two, and a live 3D transform during the page turn. This is a data-driven 3D book view, not a renderer of individual PDF file pages.

The PDF generator now streams a branded cover and six-card A4 pages, with a QR link, page numbers, recorded product data, and allowlisted product images when available. Structural fixture tests pass for full, category, SKU, and private staff PDFs; a seven-SKU fixture produces two content sheets. The cover and a six-card content page were rendered with macOS CoreGraphics and visually inspected using fixture data. Large live-catalogue performance and real product photography still need review.

The user chose a **separate staff-only price code** (`P-01250` for EUR 12.50), so public SKUs remain unchanged and do not encode prices. Admin and super-admin accounts may fetch price/code data and a staff PDF through protected endpoints. The public catalogue DTO test confirms that prices and staff codes are absent. There is no marketer role in the current user schema; the user chose to wait for a new marketer role rather than treat vendors as marketers. Marketer price access is therefore **not implemented**. No database migration or role change was run.

Latest checks: backend build/typecheck, frontend typecheck/lint/build, and 12 targeted backend tests pass. Lint reports existing warnings. MongoDB integration remains unavailable without isolated `MONGOD_BIN`; no production database was accessed.

## Catalogue viewer, filter and PDF template update — 2026-12-11

- Installed `react-pageflip` and switched the six-SKU-per-page book reader to its page-turn renderer. The reduced-motion path remains a static paginated view. Public SKU IDs remain unchanged; separate staff-only `P-xxxxx` price codes stay behind the protected staff endpoint. Marketer access is still deferred until a marketer role exists.
- The catalogue family navigation now has a filter control at its right. The filter drawer uses the existing Headless UI select component. Selects and checkboxes update the URL immediately; text and number fields apply on debounce, blur or Enter. The Apply buttons were removed.
- Added an admin-only catalogue PDF template endpoint and Settings editor for cover title/subtitle, introduction, service text, accent colour and categories on the full-catalogue cover. Newly generated PDFs now have a selected-category cover, a category and services second page, then six SKU cards per content page. Existing PDF routes remain unchanged. The template is additive to the settings document; no migration was run.
- Added a guarded, idempotent 12-product preview seed. It requires `NODE_ENV=test` and a localhost `catalogue_preview` MongoDB. The project's default `npm run seed` remains destructive and **was not run**. The configured remote MongoDB was not contacted. A temporary MongoDB 7.0.24 instance was used to run the seed twice, then test full/category/SKU PDF queries; the integration test passed. Preview products are explicitly labelled `TEST ONLY`, have zero placeholder prices and no images. A four-page preview PDF was generated in `/private/tmp/gbl-catalogue-preview-12.pdf`; cover and information page were rendered for visual inspection. The category descriptions on the preview information page were added to the fixture seed after inspection.
- Production builds passed for Next.js, admin Vite and Express TypeScript. Frontend typecheck and lint passed; lint reports existing warnings. Six targeted PDF/security tests passed. The isolated preview integration passed after allowing a localhost listener; an initial sandboxed run failed with `listen EPERM`, which was an environment restriction, not a test assertion failure.
- A second sequential Next.js production build passed after the final category/filter layout edit; it listed the catalogue, book and SKU routes. The admin build passed after the template preview link was connected to its configured API base URL.

**Remaining verification:** the new page-flip and filter interactions, admin template edit/save, PDF download, image layout and mobile QR navigation still need an end-to-end browser check against a running isolated API. Large-catalogue PDF performance, printed paper quality, and real product photography remain unverified. The E-Catalogue is not yet declared production-ready.

## Book catalogue grid and variant detail — 2026-12-11

The book route now opens with a responsive variant grid (one column on mobile, two on tablet, three or four on wider screens) and retains the 3D flipbook through a view switch. Cards use a 4:5 image area and display category, title, variant/color/size, the full SKU, and either authorized staff pricing or a price-on-inquiry label. Client-side category, color, and title/item-code/SKU search filter the current server result page. A Headless UI detail drawer shows available gallery images, description, item code, SKU, material, dimensions, size, color, stock status and a copy-SKU action. Variant switching updates those details. The public API gained variant image-list and coarse stock-status fields, but still does not return prices.

The twelve `TEST ONLY` seed products were placed in a disposable local MongoDB by prior user choice. They are **not** in the configured website database and therefore will not appear on the live book route. No production database writes were made. The real catalogue continues to show only existing published products from its configured API.

Verification for this update: frontend typecheck, lint and production build passed; backend typecheck/build passed; six targeted PDF/security tests passed. The isolated MongoDB integration test passed after asserting 12 unique fixture variants, item codes, stock status, empty image arrays, category/SKU search and no public price fields. The first integration run exposed an absent image-list field for variants without images; this was fixed and the test passed on rerun. Browser interaction and real database content were not verified.

## Editable catalogue covers, admin template navigation, and 20-product preview — 2026-12-11

The book cover and final page now read the same database-backed catalogue template used by PDF generation. Admins can edit cover title/subtitle, back title/text/contact line/button label, accent colour, category introduction and service text on the new **Front templates** dashboard menu page. The page links to the existing quote PDF, website banners and website navigation editors. `GET /api/v1/catalogue/template` returns only the public catalogue template fields; `PATCH /api/v1/settings/catalogue-template` remains admin-only. The PDF now appends the editable back page. Old settings documents use defaults for new fields; no migration or production database write was run.

The book category selector and fixed-width search form share one row on tablet/desktop; the search stays on the right when more categories are added. On small screens they stack. `react-pageflip` now animates phone and tablet portrait pages, while desktop keeps the two-page spread. Reduced-motion users retain ordinary paginated pages. A temporary Chrome fixture confirmed cover opening and back-page navigation at 390, 768, 1024 and 1280 px, with no document overflow. The category selector navigated to `/catalogue/book?category=rugs` in the fixture. Real-device touch and camera checks remain outstanding.

The guarded preview seed now upserts **20** explicitly marked test products, four per canonical family, while preserving the original twelve fixture keys. It still refuses non-localhost or non-`catalogue_preview` databases. The isolated integration test ran the seed twice, checked 20 products and category counts, persisted custom cover/back template fields, and verified full/category/SKU PDF pagination. The configured production database was not used. A repeatable disposable preview API is available:

```sh
cd gbljute_backend && npm run preview:catalogue
# in another terminal:
cd gbljute_front && API_BASE_URL=http://127.0.0.1:5050/api/v1 BACKEND_URL=http://127.0.0.1:5050 npm run dev
```

Open `http://localhost:3000/catalogue/book`. Stopping the preview API removes its temporary database. The 20 products do not appear in the configured live database.

Final checks: Next.js, admin Vite, and backend TypeScript production builds passed; backend typecheck and frontend/admin lint passed with existing warnings. Four targeted PDF/security tests passed. The isolated 20-product integration passed after asserting all five families contain four fixtures each and custom cover/back template values persist. The disposable preview API was smoke-tested at `127.0.0.1:5050` (20 total, four rugs, template endpoint) and stopped. The local browser fixture returned successful cover-to-page and back-page turns at 390, 768, 1024, and 1280 px with no document overflow. At 1280 px the back cover appears beside the last product page; the Next control is disabled for that final spread. Live production data and real touch hardware remain unverified.

## Editorial PDF and book template update (2026-12-11)

- Added additive `AppSettings.catalogueSettings` for cover, four overview blocks, and contact page. Existing `cataloguePdfTemplate` remains for the legacy PDF and staff PDF routes.
- Added optional `Category.heroSection` for subcategories; a missing hero uses category name/description/image. Admin can edit these fields in Front templates. No existing category/product IDs or records were migrated.
- Added `GET/PUT /api/v1/catalogue/config`, `GET /api/v1/catalogue/pages`, `GET /api/v1/catalogue/export-pdf`, and `PATCH /api/v1/subcategories/:id/hero` (also available at `/api/subcategories/:id/hero` and `/api/v1/categories/:id/hero`). PUT and PATCH require admin authorization. Public responses carry no prices.
- The new export uses HTML/CSS with A4 `@page`, a cover, editorial overview, per-category hero, four product cards per sheet, and contact page. The book uses the same config and category ordering. Existing `/api/v1/catalogue/pdf`, `/staff/pdf`, and SKU sheet routes remain available.
- The backend now discovers an installed Chrome/Chromium browser automatically; `CHROME_EXECUTABLE_PATH` can override its path. If no browser is installed, `/export-pdf` serves the existing public PDFKit catalogue with an `X-Catalogue-Renderer: legacy-fallback` header so downloads remain available. The renderer embeds only bounded HTTPS Cloudinary or Unsplash JPEG/PNG/WebP images; unavailable images print a placeholder. It creates and deletes a temporary HTML/PDF directory per request. No Puppeteer dependency was added because the package registry was unavailable. Chrome CLI was used instead. Chrome sandboxing stays enabled by default; `CHROME_NO_SANDBOX=true` is an explicit deployment-only override for environments where the Chrome sandbox cannot run.
- The textual reference image descriptions were implemented; the referenced JPG files were not present in the repository. Exact visual matching to those JPGs remains unverified.
- Verification: backend build and TypeScript check passed; frontend build passed; admin build passed. The isolated editorial HTML test passed, and installed Chrome rendered a five-page A4 sample PDF. Database-backed end-to-end testing remains blocked by unavailable `MONGOD_BIN`; no configured production database was accessed. Browser visual inspection of the revised book and PDF with real product images remains outstanding.

### Final checks for this template update

The disposable `catalogue_preview` integration test passed outside the filesystem sandbox because local socket binding was blocked inside it. It seeded 20 fixture products twice without duplicates, checked category counts and public price secrecy, created a subcategory hero, saved cover config, checked selected-category output, and generated the editorial PDF with Chrome. The production MongoDB URL was never used. The stand-alone HTML/PDF smoke test also passed and confirmed five A4 sheets. Backend, admin, and frontend builds passed; lint passed with existing warnings. Browser inspection against the actual website and reference JPG comparison are still pending because the referenced JPG files were not supplied and no production data was accessed.

### Catalogue download fix

The public catalogue download link passes the selected category to `/api/v1/catalogue/export-pdf`. The backend discovers Chrome/Chromium automatically instead of requiring an unset local environment variable. If no browser is available, it uses the existing PDFKit route as a compatibility fallback. The fallback PDF uses the legacy layout; install Chrome/Chromium for the editorial layout.

**Download verification:** With `CHROME_EXECUTABLE_PATH` unset, the disposable 20-product preview API returned HTTP 200 for `/api/v1/catalogue/export-pdf?category=rugs`, `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="category-catalogue.pdf"`, and a valid five-page PDF. The preview server was stopped afterward. The fallback path for hosts without Chrome is implemented but was not exercised on this machine because Chrome is installed.
