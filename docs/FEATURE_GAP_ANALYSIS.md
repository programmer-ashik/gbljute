# Global Jute feature gap analysis

## Floating bottom navigation — 2026-12-15

The storefront header previously rendered the main navigation at the top and grouped product/category links under Shop. The main links now live in a fixed bottom dock: Products, B2B, Categories, Catalogue, and Search. Home is no longer a menu item; the logo still links home. Categories opens the existing CMS/category-tree mega menu with an upward transition. On mobile, one dock control opens the existing full-screen navigation with nested category expansion. The top row continues to contain logo, account/cart, language, and currency controls.

## Footer social links and mobile panels — 2026-12-14

The mobile footer now uses the reference's two-column sequence: six navigation tiles, paired customer-service/social panels, and paired legal/language panels. Existing routes supply the navigation tiles. Social profiles were previously absent from CMS; the site settings document now stores optional Instagram, YouTube, Facebook, and LinkedIn HTTPS URLs. The public CMS payload and footer render only configured profiles. The third-party example URLs were not installed as GBL Jute links.

## Footer redesign — 2026-12-14

The storefront footer used a dark four-column layout. It now follows the supplied light panel reference with grouped contact, catalogue, service, explore, legal, and language content. Existing CMS contact and navigation links remain the source of destinations. The layout stacks on narrow screens, uses two columns on small tablets, and five columns on desktop. The screenshot's third-party social, policy, and company links were not copied because this site has no verified matching destinations.

## Catalogue PDF product layout — 2026-12-14

The public `/api/v1/catalogue/export-pdf` previously rendered four large product cards per page. Both Chrome HTML and PDFKit fallback now render up to eight compact product listings per page in two columns, following the supplied reference. Each listing keeps image, name, category, color, SKU, QR and product link. Public export remains price hidden; staff fallback still displays authorized prices. No data migration or endpoint change is needed.

## Create-product completion feedback — 2026-12-14

The admin create form previously showed success when `POST /products` returned, although the saved product could still have `translationPending: true`. The existing Express/Mongoose translation worker completes localized product fields asynchronously. The create form now checks the saved product through `GET /products/:id` until the worker clears that flag. Provider failures remain queued for retry, so completion time depends on translation service availability. No schema or endpoint contract changed.

## Product translation finding — 2026-12-13

The five configured locales are English, Spanish, Dutch, German, and Arabic. The prior create path translated many fields synchronously and could exceed the proxy timeout; its later 4.5 second budget saved source-text placeholders without a completion path. The configured database had six products at inspection, and JULA-001 had distinct title, description, and SEO title values in all five locales. Google Translate returned HTTP 429 during verification; MyMemory returned translations for a test phrase in all four target locales. An additive pending/lease/retry worker and backfill command now provide a completion path. Existing product backfill and final database verification must be recorded separately from code/build verification.

## Scope and evidence

Repository audit, 10 December 2026. “Present” means an existing source path connects the UI to the API. “Partial” includes working foundations and disconnected code, distinguished below. “Missing” means no corresponding application flow was found. Production data, deployed routes, supplier evidence and live integrations were not inspected. The roadmap and database plan describe proposed changes.

## Application map

| Surface | Current entry points and behavior to preserve |
|---|---|
| Storefront | Next 15 App Router, React 19, Redux Toolkit/RTK Query. Server pages in `gbljute_front/src/app` load localized metadata and data through `src/lib/catalog.ts`. Interactive views and endpoint hooks live in `src/views` and `src/services/api/endpoints`. Home, categories, products, ID/slug/path and locale detail URLs, CMS/blog, privacy/contact, auth, cart/checkout/order, wholesale, quote, account quotations and import calculator already have routes. Preserve sitemap, canonical links and existing redirects. |
| Design | `app/globals.css` defines canvas, sand, sage and jute colors, Inter body and Plus Jakarta Sans display typography. Reuse Header, MegaMenu, Footer, ProductCard, ProductGallery, CatalogImage, FilterListbox, TemplatePicker and existing responsive layouts. Add keyboard focus, reduced motion, empty/error/loading states and small-screen checks to the existing views. |
| Admin | Vite/React Router, `gbljute_adminDashboard/src/App.tsx`, ProtectedRoute and DashboardLayout. Category tree/form, analytics, delete/restore, product create/edit/detail, stock panel, dynamic variant inputs, image upload, templates, orders, carts, users, reviews, quotation editor/template, import rates, settings and CMS (including certificates) already exist. Preserve their API contracts and keyboard interactions. |
| API | Express 4 TypeScript. `gbljute_backend/src/server.ts` mounts routers directly. Public catalogue shopping uses /api/v1/products and categories, also /api/products for compatibility. Product/category controllers validate via Zod and delegate to services and repositories. Cart/orders/reviews/wishlist, users/admin, notifications, wholesale inquiries, payments/uploads, CMS/templates, quotations/settings/import have separate routers. Stock and order logic already consume SKU. Do not infer exposure from a controller filename or the shorter routes/index.ts list. |
| Infrastructure | Mongoose 8, optional Redis cache paths, request ID, cookie/JWT auth, language/localization, CORS, Helmet, rate limits, sanitization, logging, upload and error middleware. Env examples separate public frontend settings from Mongo, Redis, Cloudinary, Stripe, SMTP and signing configuration. Jobs handle abandoned carts and low stock. CI conditionally runs backend tests and builds frontend/admin. None of the three manifests defines a test script. |

## Capability inventory

| AGENTS.md capability | Assessment and action |
|---|---|
| Category placement | **Present** for assigned primary/subcategory and descendant list queries. ProductService resolves descendants and validates creation, CategoryService checks cycles. **Partial** for canonical families, effective parent validation on partial patch, shared visibility/counts and immediate cache coherence. Create secondary memberships and durable redirects. Placement means selecting a valid family once and deriving listings from that relationship. Ambiguous material or legacy mappings need editorial review. |
| Products and variants | **Present** embedded variant SKU, size, color, localized copy/media, dimensions, price/stock, primary flag, product HS/origin, MOQ, GSM, care, lead time, packaging, volume tiers. **Partial** category configuration lives in admin config/categoryVariantFields.ts and product field definitions/free-form attributes. Add versioned category definitions, canonical units, immutable identities, verified evidence, capacity/sample fields, lifecycle/history and CSV dry-run/error report. Preserve itemCode and legacy products with sparse fields. |
| Live catalogue | **Present** /products reads URL category, subcategory, search, price, customizable, discount and page. /wholesale renders WholesaleCatalog in its catalogue flow. **Partial** backend CatalogRepository/Service/Controller have list, book data, comparison, PDF/spec sheets and events. No catalogue router is mounted in server.ts. Comparison operates on product IDs. Create SKU deep links, dynamic attribute facets, accessible flipbook/paginated alternative, 2–4 SKU drawer, scale guidance, saved editions and sample requests. |
| Distribution, language and attribution | **Partial** localized product/SEO data and dictionaries already extend beyond en/es. Preserve those locales and current shop currencies. CatalogEvent records visitor, qr, mkt and several actions. Consent UI/ConsentScripts exist. Missing verified end-to-end QR issuance/scanning, campaign scope, RFQ conversion, first/last touch, attribution windows, UTM, bot filtering, deduplication, deletion and marketer reporting. |
| Price visibility | **Partial** existing retail prices, tiers, settings and conversion helpers. No complete hidden/indicative FOB/marketer entitlement for all representations. Add field allowlists before connecting catalogue controllers, filter/sort, server rendering, feeds, PDFs or shared caches. Existing retail channels require an explicit separate policy. |
| BOQ and designs | **Partial** quoteSlice persists local drafts, quotation API supports multiple items, draft editing, previews and template/colors/position. Store merges by productId, so two configurations of one product collide. Create line IDs, SKU and option snapshots, guest claim/merge, clone/reorder, revisions, private per-line art, scoped design presets and validated family/dye options. |
| Export calculations | **Partial** product-quote, pricing, cbm, container, fx, landed-cost, import-cost service/settings and WholesaleCalculator exist. Current volume capacity and air-per-CBM rates are insufficient for a weight/stack constrained offer. Implement rule versions, rounding, route/term/tax treatment, split shipment, rate provenance and buyer/internal profit separation. |
| RFQ and buyer hub | **Partial** quote preview/create/submit/my/detail/status/send/PDF, email, admin and account pages exist. Status is mutable, historical acceptance/revision immutability and buyer organization scope are missing. Add RFQ transitions, expiry, negotiation, assignments, quote revisions, acceptance, secure portal, samples/courier, production milestones, evidence-based PSI, shipment documents and verified payment milestones. |
| Differentiators | **Partial** template customization, calculator, CMS certificates and notifications can underpin design workspace, scenarios, trust center and alerts. **Missing as complete flows** photographed material/swatch library, annotated design revisions/presets, feasibility rules, saved landed scenarios, illustrative load plans, batch provenance/passport, marketer leads/commission/payout, dated trust evidence, validated reorder, editable RFQ quality checklist, personalized catalogues and deduplicated operational alerts. |
| B2C readiness | **Present** retail cart, checkout, payment/order code and product B2B/B2C flags. Preserve existing retail behavior. Add explicit RFQ rollout flags. Future EU retail expansion needs separate verification of payments, shipping zones, returns, accessibility, privacy, product safety and jurisdiction-specific taxes before launch. |

## Security findings and release gates

1. **Quote privacy and ownership.** In routes/quotation.routes.ts and controllers/quotation.controller.ts PDF retrieval lacks an owner gate. Submit uses optional auth and services/quotation.service.ts compares email only when supplied. List/get ownership also relies partly on client email. Require a verified principal or scoped, expiring grant for every private object and action. Test anonymous, wrong buyer, correct buyer, revoked link and authorized staff separately. Review existing emailed links and offer an authenticated replacement.
2. **Buyer-controlled prices.** The buyer-facing quotation validator accepts unitPrice and the service prefers it to the product price. Recompute preview, draft, submission and issue from server records. Put authorized overrides behind a distinct permission, reason and audit event. Existing admin editing needs a compatible staff path.
3. **Visibility and caching.** CatalogRepository list restricts active category IDs, while findByIdOrSlug checks product activity alone. Product list accepts an isActive parameter through the service. Prove the public route cannot weaken visibility. Enforce the same effective ancestor/channel/lifecycle rule on search, direct detail, related products, counts, PDFs and SEO. Price-filter result counts can disclose hidden price bands. Partition or bypass caches by entitlement, edition, locale and currency. Include category, pricing and branding changes in invalidation.
4. **Roles.** Current User roles are customer, vendor, admin, super_admin. authorize middleware treats super_admin specially, quotation controller/service also use literal admin comparisons. Centralize capabilities and test those paths before introducing org memberships or delegation. Never infer marketer permission from vendor.
5. **Privacy and uploads.** Product media and quote design URL strings have different ownership requirements. Use private asset IDs, allowlisted content with byte/size checks, quarantine/scan and manual review, signed short-lived downloads, retention and access logs. Restrict PDF remote asset sources and paths, escape untrusted text, bound generation and rate-limit public forms. Redact tokens, PII and internal costs from telemetry. Provide opt-out, consent evidence, export/deletion and configurable retention.

## Verification boundary

Findings above are from local source tracing. Lint, build and typecheck results are recorded in the roadmap. No database fixtures, authenticated browser sessions, QR scans, paid services, production credentials or live commerce transactions were used.

## Editorial catalogue template update — 2026-12-11

Reuse: `AppSettings`, `Category`, `readCatalogue`, existing Front templates navigation and book reader. Extend: additive `catalogueSettings`, category `heroSection`, public page/config/export endpoints, and admin editors. Create: HTML template and Chrome PDF renderer. The old PDFKit routes and template remain for compatibility. No data migration was run. Category ordering continues to use existing `sortOrder` control. The referenced JPGs were not available, so exact visual matching and browser review with real images remain open. See `ECATALOGUE_STATUS.md` for tests and setup.
# Category media gap analysis — 2026-12-12

The repository uses React, Express/TypeScript, MongoDB/Mongoose, and Cloudinary. Categories had one `image` URL. The admin image field deleted files before the category save; update cleanup handled the single image only. The category seed used legacy slugs and `--categories` deleted records and recreated IDs. The full `npm run seed` path still drops collections and must not run against production.

| Capability | Status and action |
| --- | --- |
| Category gallery | Added optional `images: string[]`; retained `image` cover for existing clients. Legacy records need no immediate migration. |
| WebP upload | Added admin-only `/uploads/category-images`, using the existing Cloudinary account and file limits. |
| Replace/remove | Admin stages gallery changes until save; category service removes retired URLs after successful update. |
| Permanent delete | Removes gallery and cover URLs after deletion. Soft delete retains media for restore. |
| Idempotent category-only seed | Inserts missing slugs and retains existing IDs, media, and edits. |
| Canonical families | `product-families.ts` defines five families; the older seed hierarchy does not yet match. Requires a separately reviewed live-data migration. |

Cloudinary cleanup is best effort and cannot be atomic with MongoDB. Abandoned uploads can remain orphaned. Seed placeholder images are remote URLs and are not converted to WebP by seeding. No live database was changed.

## Product WebP, item codes, and preview (2026-12-12)

Product records already store `images` as an array of image objects and variants store image arrays. The admin uploader previously sent product files through the generic image endpoint without WebP conversion. Existing item codes use several legacy formats; replacing them would break live references, so new auto-generated codes use the short format while existing codes remain unchanged. The category prefix map is stored per category and must be assigned against the live category collection; this workspace has no verified production database snapshot. The admin preview is illustrative and uses unsaved form values.

## Product form identity and media selection (2026-12-12)

The form previously generated a slug only while blank, so editing the title after the first keystroke left a stale slug. New variants copied the same default SKU. The item-code API was called only by a manual button. Product image upload and URL entry were separate controls, and the uploader remounted image rows in a scrollable Outlet. Product SEO inputs were already optional in validation but appeared as a full required-looking section. The backend product model had only a product-level item code and no persisted variant item code/slug fields.
# Book view editor update (2026-12-15)

Follow-up: the admin editor now also supports a separate background color and uploaded image around the book. The reader removes a hardcoded red background override, adds paper-edge shading, and sends the cover click explicitly to page 1 (overview). These live reader effects are separate from PDF output.

The overview picture now has a distinct `reader.overviewImage`. Older saved overview-block images are used only as a read-time fallback when that new field is absent. Reader page backgrounds and the surrounding background do not supply the overview picture. The Book view editor owns reader appearance; the editorial template no longer offers a duplicate reader appearance form.

Reader rendering fix: `page-flip` replaces the outer page element's inline `cssText` during rendering, which discarded the configured page colour and background image. The configured visual style now lives on a full-size inner page surface, while the flip library controls only the outer element.

The repository uses a Next.js public frontend, Vite/React admin, Express API, and Mongoose settings. The existing editorial catalogue already provided cover, overview, category hero and contact content, plus reader font, text colour, size and an uploaded image. It did not provide a dedicated admin menu, full background colour, shared header/footer, or positioned text. This increment extends the existing settings record and `/catalogue/config` endpoint; no collection migration or paid service is required. Existing catalogue and PDF routes remain in place.

The new editor controls live book page color, an uploaded page background image, common header/footer and draggable per-page text. The area around the book inherits the website's `bg-canvas` color. Product data and the existing editorial text remain managed by their existing screens. The server PDF renderer does not yet reproduce the new positioned overlays or the reader background; PDF parity is a separate follow-up and should be tested before claiming it.

# Homepage enhancement (2026-12-16)

Hero media follow-up: the CMS banner model had only one image, which powered the rotating right side; there was no upload slot for the fixed left side. The optional `leftImage` field on the first active hero banner now supplies a left background image under a readable overlay. Existing banners continue to work without it.

Follow-up: the rail's card markup constrained links to 280px while an inner image used a 7xl minimum width and a red background, so images were clipped and did not behave as banners. The hero paused image rotation on pointer entry anywhere in the entire section, including the fixed left copy. The rail now displays one full-width, 300px-high image per slide; the hero pauses only while interacting with the image side.

The homepage already receives localized CMS hero banners, certificates, partners and blogs. Banner, certificate and blog admin screens are existing content controls. The former credential display replaced CMS wording with hardcoded fallback claims and showed cards even without records; the homepage now displays only supplied certificate entries. The previous catalogue rail depended on published products marked as new arrivals; the backend has no guaranteed entries in that feed. An additive `CatalogueRailItem` CMS collection now gives admins explicit control over each rail card's image, localized title/subtitle, internal destination, order and visibility. The public CMS response returns only active cards; when none exist, it derives cards from active, undeleted parent categories with images. No business imagery or claims are invented. The hero uses the first active banner for fixed copy and rotates active banner images on the right. Layout choices remain code-defined.

## Responsive homepage hero — 2026-12-17

The hero supports an optional mobile banner image in addition to the existing desktop banner image. Mobile images should use a 1080 x 1920 portrait composition (9:16); desktop images should use 1920 x 1080 (16:9). The store renders the mobile image below 768px and keeps the existing desktop image for larger viewports. Existing banner records require no migration and continue to work with the desktop image. When no mobile image exists, the narrow-screen fallback uses `object-contain` rather than stretching or distorting the desktop image.

