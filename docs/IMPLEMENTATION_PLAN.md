# Implementation plan

The maintained [implementation roadmap](IMPLEMENTATION_ROADMAP.md) contains the phases, release gates, permissions, calculation rules and verification results. Its companion [database change plan](DATABASE_CHANGE_PLAN.md) covers migrations and rollback.

## Editorial catalogue template checkpoint — 2026-12-11

Implemented: admin-editable cover/overview/contact and subcategory hero, shared book/PDF page sequence, 2×2 product sheets, category-specific cover, additive API routes and schema. The public PDF and PDF QR now use `/api/v1/catalogue/export-pdf`; the prior `/pdf`, staff PDF and SKU sheet routes remain. No migration or existing record rewrite was required. The renderer needs `CHROME_EXECUTABLE_PATH`; Chrome sandboxing is on by default. Isolated 20-product integration and Chrome PDF pagination tests pass. Next verification: inspect actual desktop/mobile book and downloaded PDF with approved production images and compare against reference JPGs when supplied. No BOQ/RFQ or other phase work is included.
# Category media implementation plan — 2026-12-12

## Shared fixed top controls — 2026-12-15

`gbljute_front/src/components/layout/Header.tsx` now reserves no page height on any storefront route. The compact right-side Sign in/Account, Cart, language and currency group is fixed on every page. Non-home pages show the small fixed left logo immediately; Home retains a large centered logo until scrolling, then slides it left. The language and currency dropdowns remain anchored to the right group. No API, schema, migration or feature flag change. Frontend TypeScript and production build pass. Browser review should check contrast and overlap against top-of-page content, especially narrow screens and all five locales. Rollback is the previous frontend bundle.

## Home hero and scroll island — 2026-12-15

`gbljute_front/src/components/layout/Header.tsx` now overlays the home hero instead of reserving a header block above it. The initial home state shows the large centered brand without cart, language or currency controls. After 80px of scroll, the brand animates toward the left of a compact translucent top island, which exposes the existing Sign in/Account route, cart count, enabled-language panel and currency selector. Non-home pages retain their existing header controls. No API, schema or migration. Frontend TypeScript and production build pass; inspect mobile/tablet/desktop scroll transitions and hero contrast in a browser. Rollback is the previous frontend bundle.

Follow-up layout adjustment: the brand now slides to a separate left-corner pill, while Sign in/Account, Cart, language and currency stay together in a compact right-side pill. TypeScript passes; visually check narrow localized labels for overlap.

Language selector follow-up: replaced the full-width top panel with a compact anchored dropdown using the currency menu's row styling. It retains all enabled locales, selected-state feedback, outside-click/Escape dismissal and an X close control. Frontend TypeScript passes; browser visual review remains.

## Scroll-responsive brand and language panel — 2026-12-15

`gbljute_front/src/components/layout/Header.tsx` now shows a large centered GBL Jute brand near the top of the page. After 80px of scroll it animates to a smaller fixed upper-left logo; a fixed upper-right language trigger opens a top panel with all enabled locales and an X close control. The prior visible Sign in/account action has been removed from the header. Existing cart, currency, search, bottom navigation, and mobile menu remain. No API, schema, migration, or role change. Frontend TypeScript and production build pass; lint reports pre-existing warnings. Verify transition, top-panel stacking, and mobile widths in a browser. Rollback is the previous frontend bundle.

## Category menu backdrop and overview link — 2026-12-15

The category panel now starts with an explicit localized All Categories link to `/categories`, including when the category API returns no rows. The open desktop menu adds a translucent dark, lightly blurred backdrop that closes on click. The bottom dock and category panel use translucent backgrounds with backdrop blur. Mobile nested navigation also exposes All Categories. Only `Header.tsx` and `MegaMenu.tsx` changed; no API, schema, or migration. Frontend TypeScript and production build pass. Browser visual review remains for blur strength and stacking on target devices.

## Category menu interaction fix — 2026-12-15

The bottom dock's Categories button and category rows now open only on click. `MegaMenu.tsx` uses one in-flow accordion section at a time, with a viewport-height limit and scrolling so subcategories cannot overlap neighboring categories. `Header.tsx` no longer opens or closes the category menu on hover. Existing category URLs and mobile nested links remain. Frontend TypeScript and production build pass; verify pointer and keyboard interaction at desktop/tablet widths in staging. No migration or API change.

## Floating bottom navigation — 2026-12-15

Affected files: `gbljute_front/src/components/layout/Header.tsx`, `MegaMenu.tsx`, and `src/app/providers.tsx`. Reuse existing catalogue routes, category tree, search, auth, locale and currency state. Add fixed centered desktop/tablet dock and full-width mobile control, upward animated category menu, full-screen mobile menu, Escape handling, and bottom page padding. No schema, migration, endpoint, role or feature flag change. TypeScript and production build pass; lint has pre-existing warnings. In staging, verify desktop hover/click/focus, mobile menu scrolling, category links, search, RTL, and footer clearance. Rollback is the previous frontend bundle.

## Footer social links and mobile layout — 2026-12-14

Affected files: CMS model, validation and service; admin site-settings type, Social Links page, route and sidebar; storefront CMS type and Footer. `PATCH /cms/settings` accepts an optional `socialLinks` array of unique platform/HTTPS URL pairs, at most four. The admin-only Website → Social links form edits these values; `/cms/public` exposes them for the footer. Existing documents default to an empty array, so no migration is required. Deploy backend before admin/frontend. Rollback is the prior app versions; the optional Mongo field may remain. Backend and admin builds and storefront TypeScript check passed. Verify saved profiles and mobile rendering against staging content after deployment.

## Footer redesign — 2026-12-14

Affected file: `gbljute_front/src/components/layout/Footer.tsx`. Reuse the existing CMS query, contact resolution, navigation, locale, and cookie-preferences action. Implement the reference's light cards with responsive one-, two-, and five-column layouts. No API, schema, migration, feature flag, or external service change. Rollback is the previous frontend bundle. Frontend production build passed; live viewport inspection remains for staging.

## Catalogue PDF product-list layout — 2026-12-14

Affected files: `gbljute_backend/src/services/catalogue-editorial-html.service.ts`, `src/services/family-catalogue-pdf.service.ts`, and `tests/catalogue-editorial.test.mjs`. Product pages use the existing canonical catalogue query and product URLs, eight listings per A4 page, with two columns and four rows. The public PDF omits prices because public price disclosure is not authorized. No schema change, migration, feature flag, or new service is required. Rollback is the prior backend release. Backend build and HTML structure tests pass; Chrome print test was blocked by local browser sandbox execution, so visual PDF inspection should be repeated in staging after deployment.

## Create-product localization feedback — 2026-12-14

Affected files: `gbljute_adminDashboard/src/pages/CreateProductPage.tsx`, `src/components/products/ProductForm.tsx`, `src/services/api/endpoints/{productsApi,index}.ts`, and `src/types/product.types.ts`. Reuse `POST /products` and `GET /products/:id`; the admin create button shows elapsed seconds while saving and while `translationPending` remains true. Success appears after completion. A status-check error reports that the product was saved without claiming translation completed. Admin build verifies types and bundling. No migration, paid service, role change, or feature flag is required. Rollback is the previous admin bundle. Browser/API verification with a configured database and translation provider remains necessary.

## Catalogue PDF media and links — 2026-12-13

The public book's PDF button uses `/api/v1/catalogue/export-pdf`, which renders editorial HTML through Chrome when available and falls back to PDFKit otherwise. Both paths now embed product QR images and clickable SKU links, add clickable category rows targeting `/catalogue?category=<slug>`, use small circular category photos on the collections page, widen product image areas, and keep page headers/footers in fixed positions. Cloudinary images are requested as JPEG renditions for print, including WebP originals. The book reader's product image has a fixed height and fills the available card width. QR destinations use configured `APP_PUBLIC_URL`; local development URLs fall back to the user-specified `https://gbltrade.es` catalogue domain. Production should set `APP_PUBLIC_URL` to the canonical public origin.

Verification: backend and frontend builds pass; editorial and PDFKit fixture tests pass (Chrome smoke requires browser sandbox access). PDFs rendered from the six current products have embedded images and URI links: editorial 26 image objects/44 links, PDFKit fallback 59 image objects/54 links. Both contain a JULA product URL and category filter links. JULA-001's WebP source loaded as JPEG. Rollback is the previous code release; no schema or data migration is needed. Mobile camera scannability still needs a physical print/mobile check after deployment.

## Product translation completion — 2026-12-13

Product create/update keeps a configurable 4.5 second total synchronous translation budget so external provider delays do not hold the HTTP request. Each provider request has a configurable 5 second timeout. The durable job uses Google's `translate.googleapis.com` `gtx` endpoint first, falls back to MyMemory, honors provider-specific 429 retry delays, and leaves failed fields on source text temporarily. New or content-edited products are marked `translationPending` in the same product document. A lease-based minute job uses a configurable 120 second per-field budget and retries to save all five locale maps (`en`, `es`, `nl`, `de`, `ar`), including product title/description/SEO, optional specs/materials/care/packaging, variants, image alt text, and customization labels. Distinct manual translations are preserved. Concurrent edits are protected by an `updatedAt` compare-and-swap check. No external paid service is introduced.

Additive schema fields: `translationPending`, `translationRetryAt`, `translationLeaseUntil`; no existing identifiers or routes change. The timeout defaults are `TRANSLATION_REQUEST_TIMEOUT_MS=5000`, `TRANSLATION_CREATE_TIMEOUT_MS=4500`, and `TRANSLATION_JOB_TIMEOUT_MS=120000`; deployments can override these values. Run `npm run migrate:product-translations` for a read-only count and JULA-001 locale summary. With a database backup, run `npm run migrate:product-translations -- --apply --process` to mark all products pending and process the first pass; the scheduled job retries incomplete items. Monitor `translationPending` count and inspect translations before declaring completion. Rollback: stop the worker; the optional fields can remain, and existing manual locale values are retained. Product creation remains functional while translation services are unavailable, but completion depends on provider availability and retry capacity.

Verification on the configured database: six products were queued and processed; final `translationPending` count was zero, all six had nonempty title/description/SEO title in all five locales, and JULA-001's existing core translations were byte-for-byte unchanged. A hidden draft product was created through `ProductService.createProduct`, persisted in 6.9 seconds, and removed; the product count returned to six. The isolated API integration test could not run because `MONGOD_BIN` is not configured. This verifies the service/database upload path, not a deployed HTTP request through Nginx.

## Category translation completion — 2026-12-13

Category create/update now stores source text immediately and queues a durable background translation job for `en`, `es`, `nl`, `de`, and `ar`. Existing manual translations are preserved, changed English names/descriptions are retried with the same lease and retry safeguards as products, and category edits no longer block on external translation providers. The additive fields are `translationPending`, `translationRetryAt`, and `translationLeaseUntil`.

Run `npm run migrate:category-translations` for a read-only count. With a database backup, run `npm run migrate:category-translations -- --apply --process` to queue and process every existing category. Rollback is the previous backend release; optional fields and existing translations remain harmless.

## Current increment

Add `images` to the category model, API validation, seed documents, and admin form. Preserve `image` as the first/cover URL. Upload category images in WebP through an admin-only endpoint. After a successful category edit, clean removed Cloudinary URLs; after permanent deletion, clean all category URLs. Keep images during soft deletion. Make category-only seeding insert missing slugs without replacing existing records.

## Deployment, migration, and rollback

No required backfill: legacy `image` displays as a one-image gallery and is copied to `images` on edit. Deploy backend before admin. Rolling back code leaves the legacy cover readable; `images` can remain in MongoDB. Do not run full `npm run seed` against production, since it drops collections. Do not automate category seeding in CI/CD. Review missing slugs and take a backup before manually running `npm run seed:categories`.

## Verification and acceptance

Run backend typecheck/tests and admin build. In staging, upload two category photos, verify WebP Cloudinary URLs and saved `images`, reload the editor, remove one and save, then verify the old asset is deleted. Permanently delete a disposable category and verify media cleanup. Check that category IDs and product links survive category-only seeding. Build checks alone do not prove Cloudinary behavior.

## Next reviewed phase

Reconcile legacy seed taxonomy with the five canonical family slugs, preserving existing links and product placement. Design additive migration/backfill and rollback before changing production taxonomy. Other catalogue, BOQ, RFQ, and pricing requirements remain separate phases.

## Production catalogue connectivity — 2026-12-12

The storefront's server-side catalogue fetch previously preferred `API_BASE_URL`, whose checked-in local value is `http://localhost:5000/api/v1`. The Next.js rewrite uses `BACKEND_URL`. Production server fetches now prefer the same `BACKEND_URL`, and catalogue failures log the API origin and status or network reason. This is a configuration-only rollout; no schema or endpoint change. Set the deployed `BACKEND_URL` to the backend origin reachable from the Next.js process, rebuild/restart the storefront, then verify `/api/v1/catalogue` and `/catalogue` publicly. Rollback is the previous storefront release; preserve existing backend data. Live verification remains pending because this environment cannot resolve the public domain.

## Environment URL and port audit — 2026-12-12

The Next.js server API base remains environment-driven: `BACKEND_URL` first in production, `API_BASE_URL` first in development, with the requested localhost development fallback. Browser API calls use `NEXT_PUBLIC_API_BASE_URL` or `/api/v1`; public metadata uses `NEXT_PUBLIC_SITE_URL`. The admin Vite proxy and port now use `VITE_PROXY_TARGET` and `PORT`; the browser API uses `VITE_API_BASE_URL` or `/api/v1`. Express reads `PORT`, `CORS_ORIGIN`, and `APP_PUBLIC_URL` through its validated environment module and trusts one reverse proxy hop before rate limiting. Example env files document local values, with Cloudinary credentials removed from the tracked template. Deploy backend, storefront, and admin with their respective production env values before restarting; no database migration is needed. Rollback is the previous code release and env set. Verify the public catalogue and admin login after deployment.

## Product WebP, short codes, and preview (2026-12-12)

- Backend: add an admin-only `/api/v1/uploads/product-images` route that requests WebP from the existing Cloudinary service. Preserve input file order in the returned URL list. Product and variant images already persist as arrays. No existing media is converted or deleted by this change.
- Item codes: add an optional unique `Category.itemCodePrefix` (four uppercase letters) and assign it once from the root/category names with collision checks. New auto-generated products use `AAAA-001` through `AAAA-999`, optionally `-AA` for a variant code through `generateItemCode`; the generator checks existing products. Retain legacy item codes and existing unique product index. Run `npm run item-code:prefixes` read-only to inspect proposed category mappings; use `-- --apply` only after a database backup and review. Prefix assignment is additive; rollback leaves stored prefixes harmlessly in place. Category schema index creation must be verified in staging before concurrent production writers use the format.
- Admin: upload product images as WebP, store multiple uploaded URLs in the existing image array, and preview unsaved product content in a labeled illustrative dialog. Product media removal is deferred until save so canceling an edit does not delete live files.
- Verify in staging: upload two files and inspect Cloudinary WebP URLs and saved product/variant arrays; create products in the same category and check sequential unique codes; check prefix collisions across the actual category tree; preview before create; edit and cancel a product without losing its current media. Do not claim the live mapping or next code without a database read.

## Product form identity and media selection (2026-12-12)

- Admin generates a live slug and unique-in-form SKU suggestions from title and variant color/size while fields remain auto-generated; manual edits are preserved. It queries the existing item-code endpoint when a category changes and shows the proposed code, while save remains authoritative. A changed database sequence is reconciled with generated variant SKUs on create.
- The product image source menu now offers WebP file upload or URL entry in one place. It restores the Outlet scroll position after upload and does not focus appended image rows. Existing URL values remain editable in expandable details.
- SEO inputs are grouped under an optional expandable section. Empty inputs continue to use title/description defaults; no SEO migration is needed.
- Add optional variant `itemCode` and `slug` fields to the existing variant subdocument. The backend resolves duplicate suffixes/slugs within each product and retains existing SKU values on edit. No backfill is required; old variants remain readable. Rollback leaves optional fields unused. Verify create/edit in staging, including repeated colors, title changes, category changes, multiple images, upload scroll, and manual identity overrides. Product-level item-code uniqueness still relies on the existing database index.
# Book view editor increment (2026-12-15)

Follow-up verification: frontend and admin TypeScript checks and backend typecheck pass. The background settings remain additive fields in the existing settings document. Confirm the first cover click opens overview on both desktop and mobile in a browser before treating that interaction as fully verified.

Book product-page update: the live reader now lays out one product variant per page with a main image and two detail positions. It prefers distinct variant and product media; when fewer than three photos exist, the detail positions use clearly labeled crops of the main photo. Product links and staff-only prices retain their existing access paths. The PDF generator is unchanged. Verify a full catalogue on narrow and wide screens with real product media before publishing the new layout.

This additive change affects `gbljute_adminDashboard/src/pages/BookViewSettingsPage.tsx`, admin navigation/routes, `gbljute_front/src/app/catalogue/book/reader.tsx`, the catalogue settings Mongoose model, and the existing `/catalogue/config` validation. The route remains public for reading and admin-only for writes. Image uploads continue through the existing authenticated template-image endpoint. Values are plain text, bounded coordinates and font sizes, validated on the server; text is rendered as React text rather than HTML.

Acceptance: the admin menu opens the editor; changing colors/image/header/footer and dragging text, then saving, changes the live `/catalogue/book` view after reload. Existing settings get additive defaults at read time. Rollback: deploy the previous code; the extra settings fields can remain harmlessly in MongoDB. No destructive migration is involved. Next increment: align issued PDF output with these reader settings, and add a live content preview instead of the current layout guide.

# Homepage enhancement (2026-12-16)

Left hero image follow-up: add optional `leftImage` to `HeroBanner`, accept it in existing banner create/update validation, return it from `GET /cms/public`, and expose a dedicated upload field in Website → Banners. The first active banner supplies this image to the fixed left half of the homepage hero. Existing records need no backfill; absent images keep the canvas background. Replacing the image cleans up the retired Cloudinary asset using existing CMS media cleanup. No route or role change. Verify image readability and crop at desktop/mobile widths with actual uploaded media; rollback is the previous app bundles.

Banner follow-up: `HomePage.tsx` renders CMS rail items as a single full-width 300px slide with automatic 5.5-second rotation, manual indicators, link overlay and reduced-motion behavior. `CatalogueRailPage.tsx` previews cards at the same width and height. The hero's pause boundary is limited to its rotating image. No endpoint or schema change; verify pointer/focus rotation, navigation and mobile cropping in a browser. Rollback is the prior frontend/admin bundles.

Reuse the existing CMS model/service/controller/routes, admin API and form controls, and homepage CMS fetch. The first homepage change affects `HomePage.tsx` and the hero-banner admin hint. The rail follow-up adds `CatalogueRailItem` to `cms.model.ts`, create/update validation, admin CRUD at `GET/POST /cms/catalogue-rail` and `PATCH/DELETE /cms/catalogue-rail/:id`, and localized active cards in `GET /cms/public`. Admin access follows the existing CMS read/write permissions. Website → Catalogue rail controls image, localized text, internal path, order and active state; the homepage renders each image at 300px height. Existing installations require no backfill or destructive migration; an empty active card list falls back to active parent categories that have images. Deploy backend before admin and storefront. Rollback is the prior bundles; optional Mongo records may remain. Acceptance: active ordered cards appear in the requested locale, hidden cards stay private, each card opens its configured page, and other homepage sections keep working. Verify with connected CMS data and narrow/desktop viewports after deployment.

## Responsive homepage hero — 2026-12-17

Affected files: `gbljute_backend/src/models/cms.model.ts`, `cms.validation.ts`, `cms.service.ts`; `gbljute_front/src/types/index.ts`, `gbljute_front/src/views/HomePage.tsx`; and `gbljute_adminDashboard/src/types/cms.types.ts`, `BannersPage.tsx`. Add optional `mobileImage` to `HeroBanner`, allow an empty or HTTPS URL in create/update validation, return it in public CMS content, and expose it as a dedicated banner upload field in the admin. No route or role change is required, and existing records need no backfill. Replacing or deleting a mobile image uses existing Cloudinary cleanup behavior. The homepage uses a 78vh mobile hero and full-screen desktop minimum, responsive `<picture>` art direction, no invalid `object-fit` utility, and `object-contain` fallback on mobile. Recommended uploads are 1080 x 1920 for mobile and 1920 x 1080 for desktop. Verify portrait crops, text contrast, fallback banners and desktop/tablet rendering before release. Rollback is the prior bundles; the optional Mongo field may remain.

