# Implementation roadmap

Phase 1 implementation was approved. Final release status is recorded below. Deliver each increment behind a reversible rollout switch where behavior changes. All paths below refer to existing application src directories unless marked proposed. Data mappings, indexes, rollout and rollback are specified in [Database change plan](DATABASE_CHANGE_PLAN.md).

## Phase 1 — Make category placement reliable, then expose sellable variants

| Order | Work and affected files | Acceptance gate |
|---|---|---|
| 1. Establish baseline and contain current quotation risks | Capture existing URLs, payloads, legacy PDF consumers, admin operations and retail flows. Correct the storefront OG route build failure in an approved isolated change. Address ownership and client price overrides in backend routes/quotation.routes.ts, controllers/quotation.controller.ts, validations/quotation.validation.ts and services/quotation.service.ts. Preserve a staff-only override path. | Existing buyer can view own quote and download the PDF. Cross-owner and anonymous access to private PDFs/submission is denied. A buyer cannot set the authoritative price. Admin can review; old emailed links have an explicit transition plan. Clean builds before deployment. |
| 2. Map and seed five canonical families | Inspect anonymized data, approve ambiguous mappings and old-link redirects, then add a standalone dry-run/upsert migration. Extend models/category.model.ts, constants/catalog-aliases.ts and services/category.service.ts. | bags, tote-bags, rugs, seagrass-home-decor and jute-home-decor each resolve once. Same IDs survive a second run. No disappearing legacy category, redirect loop, cycle or silent reclassification. |
| 3. Centralize placement | Extend models/product.model.ts, validations/product.validation.ts, services/product.service.ts, repositories/product.repository.ts and catalog.repository.ts. Validate the resulting record even on partial patches. Compose primary, secondary and descendants; define counts as distinct products, and SKU counts separately. Apply the same published/channel/ancestor filter to all reads. | Admin and direct API create/reassign/publish/archive produce identical listings, counts and search. One product in two eligible branches appears once. Unpublished records disappear from detail, related, metadata and export inputs. Failed writes leave no partial membership. |
| 4. Define sellable SKUs and category attributes | Extend embedded variants, backend product validation and admin config/categoryVariantFields.ts, components/products/ProductForm.tsx and DynamicVariantFields.tsx. Keep stable SKU on update, validate metric fields and allowed values per family, support unknown legacy fields on read, retire sold variants. Add CSV dry-run and row-level errors after individual writes enforce the same invariants. | Duplicate/case-colliding SKUs fail under concurrency. Existing cart, order and stock history resolve. Attribute types, units and buyer visibility agree between admin, API and SKU detail. Invalid import rows report reasons; replay produces no duplicates. |
| 5. Connect the live catalogue | Extend frontend app/products/page.tsx, lib/catalog.ts, views/ProductsPage.tsx, ProductDetailPage.tsx and existing category editor. Proposed additive GET /api/v1/catalogue?category=&page=&sort= and GET /api/v1/catalogue/variants/:sku return projected localized items/facets or 404. Wire catalog.controller.ts in server.ts only after policy checks. Add SKU selection to existing deep links and specifications. | Old links and filters work. New URLs restore category, sort, filters and SKU after reload. Keyboard and mobile navigation work. Test cache invalidation on old and new ancestors, unpublish, category rename and worker retry. No hidden prices in HTML, JSON, filters, caches or downloadable previews. |

Phase 1 uses database stages 1A–1D. Compare the existing 60-second storefront fetch revalidation and 300-second category cache with the agreed freshness target. A privacy/publication withdrawal must bypass stale content immediately. Use a durable retryable event for derived caches and expose failed or delayed invalidations to operators.

## Subsequent phases

| Phase and dependency | API, UI and migration scope | Acceptance and release gate |
|---|---|---|
| 2. Catalogue distribution, after query parity | Reuse services/catalog.service.ts, catalog-pdf.service.ts, controllers/catalog.controller.ts, constants/catalog-labels.ts, i18n/dictionary.ts and cookie consent components. Add accessible book/pagination, SKU comparison, tear sheets, illustrative scale, sample/swatch intake, QR generation and consented analytics. Suggested GET /catalogue/book, POST /catalogue/editions, GET /catalogue/editions/:id/pdf, POST /samples and /campaign-events under /api/v1. Persist editions/campaigns in DB stage 2. | Full/category PDF matches frozen visible SKUs, language and audience. Explicitly handle existing 400-book/600-PDF limits via paging/queued jobs, never silent omission. Test 2–4 distinct SKUs, keyboard controls/reduced motion, scannable mobile QR including category/product/campaign links, opt-out and duplicate events. |
| 3. BOQ customization, after SKU identity and audience policy | Extend store/quoteSlice.ts, utils/quoteDraft.ts, components/product/ProductCustomizer.tsx, views/QuotationPage.tsx and template/upload services. Proposed POST /boqs, PATCH /boqs/:id with expected revision, POST /boqs/:id/lines and /assets. DB stage 3. Guests use expiring claim tokens; signed-in drafts are org-scoped. Merge by stable line identity. | Two lines can use the same SKU with different artwork, quantities and options. Verify clone/reorder/export, guest merge replay, cross-buyer denial, unsupported combinations, manual review and retained draft on conflicting edits. |
| 4. Export estimates, after validated quantities/pack data | Extend utils/product-quote.ts, cbm.ts, container.ts, landed-cost.ts, fx.ts, services/import-cost.service.ts, admin ImportCostPage.tsx and buyer ImportCalculatorPage.tsx. Proposed POST /pricing/estimate returns visible itemized values, currency, assumptions, timestamp and version. DB stage 4. | Deterministic fixtures cover the calculation contract below, stale/missing rates, unauthorized overrides and every supported term. Reproduce a submitted estimate after rates change. |
| 5. RFQ and operations, after BOQ snapshots and reproducible prices | Extend services/quotation.service.ts, quotation-pdf.service.ts, email.service.ts, account/admin quotation pages. Add POST /boqs/:id/submit, POST /rfqs/:id/transitions and /quotations/:id/revisions, scoped acceptance, sample tracking, production/QC, shipment/payment milestones and document vault. DB stage 5. | One submission creates one RFQ under retries. DRAFT → SUBMITTED → UNDER_REVIEW → QUOTED → ACCEPTED requires actor and expected version. Define allowed revision requests, rejections, expiry and cancellation by source state. Optional conversion creates one order. Never mutate accepted snapshots. Reorders clone specs and recheck availability, lead time and current prices. |
| 6. Differentiators and hardening, after validated operational data | Build scoped marketer workspace, material library, annotated design/presets, feasibility alternatives, saved scenario studio, illustrative carton planner, batch passport, dated trust center, reorder differences, optional editable RFQ checklist, personalized expiring catalogues and configurable alerts. Extend CMS, settings, catalogue event and notification paths. DB stage 6. | No unsupported compliance claims, automatic binding quotes or inferred payouts. Test campaign isolation, privacy deletion, alert deduplication and accessible performance. Keep new EU retail workflows behind independent flags pending market, tax, payment and policy validation. |

Each phase ends with lint/typecheck/build, focused unit and API tests, legacy URL/retail regression checks and an admin-to-buyer walkthrough on staging. Record migration counts, exceptions, screenshots where feasible, flag state and rollback result before requesting the next phase. Final end-to-end fixture runs admin SKU creation → family placement → two configured BOQ lines → RFQ review → issued PDF → authorized acceptance.

## Buyer customization contract

Bags/totes need length, width, gusset, handle/strap dimensions and material, lining, closure, decoration method, logo position, print area and packaging. Rugs need shape including runner, dimensions, weave, thickness/applicable GSM, border/tassels and backing. Decor needs shape, set count, dimensions, handles/lids/liners, finish and accents. Natural/dyed selections record Pantone/swatch, affected parts, dye lot minimum, setup, color approval and lead-time delta. Use versioned rules and layered illustrative previews. Record feasibility conflicts for manual review without silently changing buyer choices.

## Pricing and logistics acceptance contract

- Resolve SKU, price list, authorized audience, currency, MOQ/tier, unit basis (piece/set/dozen), customization and effective rule on the server. Adjusted unit FOB equals base FOB plus per-unit customization and dye. Multiply by validated quantity, then add separately itemized applicable one-time setup, tooling, samples or packaging exactly once. Require approval for scrap/yield, low margin and overrides. Store original currency, conversion direction/source/time, decimal rounding stage, inputs and rule versions.
- Carton CBM equals length × width × height in cm divided by 1,000,000. Round carton count up from units/units-per-carton before multiplying by carton CBM. For example 11 units packed 10 per 50 × 40 × 30 cm carton require 2 cartons and 0.12 CBM. Include gross packed weight, tare, stackability and orientation. Validate pallet and 20/40/40HC limits using effective dimensions, payload and utilization. Flag overflow; volume alone cannot guarantee fit.
- Air uses maximum of actual gross and volumetric weight, with carrier divisor, unit basis and service rounding. Split air/sea legs must exactly sum to line quantities, with separate charges and timelines. Reject zero pack sizes, negative inputs, invalid currency or incompatible units.
- Configure destination (Spain initially), route, effective period, insurance, handling, clearance, duty/HS basis and last mile. Separate seller/buyer responsibilities for FOB, CIF and DDP. Configure VAT/IVA treatment and taxable base per effective rule, including exemption, reverse charge and recoverability where validated. Separate recoverable tax, nonrecoverable cost and cash outlay. Missing or stale assumptions trigger review. No universal Spain rate, freight tariff or guaranteed capacity.
- Buyer profit equals resale revenue less landed economic cost, with explicit tax treatment. Margin divides profit by revenue, markup divides profit by cost. Return unavailable on zero denominators. Internal export margin separately uses approved factory costs, overheads, commission, financing and logistics. Label estimates **Not a final quotation**. Freeze exact assumptions, fees, FX and pricing-rule version on submission and issuance.

## Permission matrix

| Principal | Allowed scope | Enforcement |
|---|---|---|
| Public/guest | Published public data, hidden-price mode by default for new B2B surfaces, own temporary draft and allowed public inquiry | Server-side projection, guest token expiry/rotation, rate limits, no private price predicates; retail display follows existing retail policy. |
| Buyer | Organization membership, own BOQs, indicative authorized FOB, RFQs, visible docs and acceptance | Check membership and resource ownership on every action, including PDF/asset downloads; limit acceptance to authorized org members. |
| Marketer | Assigned campaigns/leads and approved pricing tiers | Scope by assignment/list/audience; opaque or signed expiring revocable links and audit. No other marketers’ leads, internal costs, thresholds or net margins. |
| Staff | Assigned review, logistics, evidence upload and preparation | Explicit capabilities for issue, override, approval, tax configuration and marking buyer-visible. Require independent approval where configured. |
| Admin/super_admin | Authorized catalogue, role, pricing and configuration management | Preserve existing role semantics, separate factory-cost access, log sensitive reads/writes with redaction. No shared public caching of privileged results. |

Use object-level authorization in addition to route middleware. Require idempotency for submission, PDF generation and notifications. Audit actors, timestamps, transitions and before/after references with correlation IDs. Keep buyer art, PII, costs and secrets out of URLs, browser persistence, hydration, shared caches and logs. Protect uploads and renderers against unauthorized URLs, traversal and unbounded work. Show buyer-visible QC completion only with reviewer evidence. Record confirmed payments only against provider/accounting evidence.

## Audit baseline, 10 December 2026

- Backend typecheck passed. The production TypeScript emit and email-template copy also passed from the project with output redirected to a temporary directory. Earlier relocated build attempts hit dependency resolution/declaration errors specific to copying or linking the installation.
- Admin production build passed with a bundle-size warning. Admin and storefront lint exited successfully with warnings. Both production frontend builds used temporary source copies and existing dependencies.
- Storefront compilation succeeded, then Next route type checking failed in src/app/api/og/route.tsx because size is an unsupported route export. Treat this as a baseline release blocker. No application fix was applied during the audit.
- No repository test script was available. No services were launched and no database operations, dependency installs, deployments or live checkout tests were performed.

## Phase 1 verification — 11 December 2026

**Phase 1 local verification passed. Deployment is pending.** The built admin dashboard, storefront, API and migration were exercised together against disposable MongoDB databases. The configured database received read-only checks. Phase 2 has not started.

| Check | Verification and status |
|---|---|
| Five families | Isolated apply created or reused bags, tote-bags, rugs, seagrass-home-decor and jute-home-decor. The configured database currently has only tote-bags (6a9682621302ad4e29c008f5) among these exact slugs. Four insertions remain pending there. Existing nested totes retain their ID and hierarchy. |
| Automatic placement and reassignment | Passed through authenticated Express create and patch, followed by catalogue reads. Secondary placement, distinct counts, stale-category removal and invalid partial moves were exercised. Lists and SKU details query MongoDB at request time. |
| Preserve products and category IDs | A reduced fixture retaining the configured inventory IDs and relationships passed two migration applies. Original fields survived the first pass and the second produced identical data. |
| SKU uniqueness | Three existing variant identities passed read-only preflight. Case-folded API collision and concurrent database collision tests passed on migrated MongoDB. Database-level reservation on the configured database awaits the index migration. |
| Publication | Draft, legacy inactive and archived SKU lookups were hidden in fixture tests. Republish made the SKU visible on the next request. |
| Attributes and variants | Inherited fields, invalid choices, numeric ranges, SKU specifications, filtering and hidden pricing passed focused tests. Admin supports secondary placements, publication and category field definitions. |
| Admin synchronization | Passed. Headless Chrome clicked Deactivate in the built dashboard and observed its Inactive state. The public SKU endpoint returned 404 on the next read. Reactivation through the admin API restored it to 200. The built Next storefront rendered catalogue results and the Spanish SKU page. |
| Existing APIs | Legacy product slug, path and search smoke tests passed, as did quote pricing, authenticated owner PDF access and rejection of anonymous or cross-account access to new private quotes. Retail checkout, payments and all unrelated endpoints were not exhaustively exercised. |
| Database integrity | Full-document fingerprints for all 2 products and 53 categories matched before and after the configured-database dry run. No write command was issued against that database. The comparison covers this verification window. |
| Tooling | All three production builds and backend typecheck passed. Both UI lint commands exited successfully with warnings. Five unit tests passed. The full integration runner reported 12 passed, 0 failed and 0 skipped, including the parent suite and inventory-copy rehearsal. The Chrome fixture now permits loopback access with proxy bypass. Teardown closes HTTP requests and awaits the shared item-code backfill before disconnecting MongoDB. An intermediate storefront run returned HTTP 500; the same rendering checks passed after rebuilding Next.js. |
| Manual decor review | Of two products scanned, exactly one needs review: GBL-GARDEN-2026-001, SKU JUTE-PLANT-CONTAINER, ID 6a97e32813ecdede69f767a6, “Plant Basket Indoor for 8inch Pot Woven Jute Planter, White,gray & Beige”. Currently gardening-industrial-supplies / horticulture. Confirm composition and whether jute-home-decor should be primary or an additional placement. The other product, PRD-JUTEBA-2026-001, Lady Jute Handbag, resolves to bags. |

**Completed in code.** The dashboard, API and catalogue support dynamic classification, inherited variant fields, SKU reservations, publication, CSV validation/draft import, search, paginated filters, SKU deep links and public price omission on the new catalogue. Existing category/product APIs were extended. New endpoints are GET /api/v1/catalogue, GET /api/v1/catalogue/variants/:sku and admin POST /api/v1/products/import-csv. Quote PDF and submission now require authentication. New quotes bind access to accounts; historic records retain the legacy client-email fallback pending review.

**Deployment checks remaining.** Verify the five canonical slugs and the deployed admin-to-catalogue flow after the target migration. The current implementation reads placement directly without a persistent catalogue cache or outbox. There is no dedicated feature flag for these Phase 1 changes. Full deployment regression, mobile accessibility sign-off and production-scale query measurements remain outstanding.

**Blocked on release decisions.** Confirm the planter placement and target deployment window. Keep existing APIs and records available, take a verified backup, coordinate the new writers with the SKU index, rerun the dry run, and apply the additive migration only to the intended target. From the backend, npm run migrate:families performs the dry run; npm run migrate:families -- --apply applies it. Avoid the existing destructive seed workflows. Validate five slugs, unchanged original IDs, counts, links, SKU identity and private quote access again after rollout. Roll back the application release first and retain additive records for reconciliation.

### Phase 1 changed files

Paths below are relative to the repository root. The Phase 0 audit documents and pre-existing workspace edits are excluded.

**Modified**

- `gbljute_adminDashboard/src/components/categories/CategoryForm.tsx`
- `gbljute_adminDashboard/src/components/products/ProductForm.tsx`
- `gbljute_adminDashboard/src/components/products/productForm.helpers.ts`
- `gbljute_adminDashboard/src/config/categoryVariantFields.ts`
- `gbljute_adminDashboard/src/pages/ProductsPage.tsx`
- `gbljute_adminDashboard/src/services/api/endpoints/productsApi.ts`
- `gbljute_adminDashboard/src/types/category.types.ts`
- `gbljute_adminDashboard/src/types/product.types.ts`
- `gbljute_adminDashboard/src/types/variantField.types.ts`
- `gbljute_backend/package.json`
- `gbljute_backend/src/controllers/category.controller.ts`
- `gbljute_backend/src/controllers/product.controller.ts`
- `gbljute_backend/src/controllers/quotation.controller.ts`
- `gbljute_backend/src/models/category.model.ts`
- `gbljute_backend/src/models/product.model.ts`
- `gbljute_backend/src/models/quotation.model.ts`
- `gbljute_backend/src/repositories/category.repository.ts`
- `gbljute_backend/src/repositories/product.repository.ts`
- `gbljute_backend/src/routes/category.routes.ts`
- `gbljute_backend/src/routes/product.routes.ts`
- `gbljute_backend/src/routes/quotation.routes.ts`
- `gbljute_backend/src/server.ts`
- `gbljute_backend/src/services/category.service.ts`
- `gbljute_backend/src/services/settings.service.ts`
- `gbljute_backend/src/services/product.service.ts`
- `gbljute_backend/src/services/quotation.service.ts`
- `gbljute_backend/src/validations/category.validation.ts`
- `gbljute_backend/src/validations/product.validation.ts`
- `gbljute_front/src/app/api/og/route.tsx`
- `gbljute_front/src/components/layout/Footer.tsx`
- `gbljute_front/src/lib/catalog.ts`
- `docs/IMPLEMENTATION_ROADMAP.md`

**Created**

- `gbljute_adminDashboard/src/components/products/ProductCsvImport.tsx`
- `gbljute_backend/src/constants/product-families.ts`
- `gbljute_backend/src/migrations/product-families.ts`
- `gbljute_backend/src/migrations/review-home-decor.ts`
- `gbljute_backend/src/routes/family-catalogue.routes.ts`
- `gbljute_backend/src/services/family-catalogue.service.ts`
- `gbljute_backend/src/utils/product-csv.ts`
- `gbljute_backend/src/utils/sku-identity.ts`
- `gbljute_backend/tests/admin-catalogue-browser.mjs`
- `gbljute_backend/tests/phase1.integration.mjs`
- `gbljute_backend/tests/phase1.test.mjs`
- `gbljute_front/src/app/catalogue/error.tsx`
- `gbljute_front/src/app/catalogue/loading.tsx`
- `gbljute_front/src/app/catalogue/page.tsx`
- `gbljute_front/src/app/catalogue/variants/[sku]/page.tsx`
- `gbljute_front/src/lib/familyCatalogue.ts`

## E-Catalogue priority checkpoint — 2026-12-11

The E-Catalogue is the current priority. Other planned phases remain on hold until this experience is complete and approved.

### Implemented locally
- Public catalogue uses the existing Express/MongoDB published-product query, five canonical family links, subcategory navigation, URL search and filters, responsive cards, quick view, sorting, pagination, and empty/error states.
- SKU page now includes gallery links for zoom, variant links, available technical fields, related products, metadata, and a specification-sheet download.
- Accessible book reader uses the same catalogue API, with chapters, keyboard page controls, thumbnails, zoom, fullscreen, product links and PDF link.
- Server PDF streaming covers full/category/spec-sheet exports and omits internal prices.
- Sitemap includes catalogue links and a first page of published SKU links.

### Incomplete or blocked acceptance items
- Production category seed/backfill is not applied. It requires separate approval; no production database changes were made.
- QR SVG generation and print downloads are implemented with an approved `qrcode` dependency, but camera scannability and deployed URL checks remain unverified.
- PDF output includes text specifications and allowlisted Cloudinary photography when available, but lacks QR codes. It also needs visual print review and large catalogue load testing.
- MongoDB-derived material/weave/color/shape facets and family counts are implemented; same-variant filter semantics and performance need integration testing.
- The book view loads 60 products at a time and needs a seamless chapter/page flow for larger catalogues.
- Browser interaction and accessibility checks are pending. Integration test needs a local `mongod` binary through `MONGOD_BIN`. A later frontend build failed during Next page-data collection despite successful compilation; investigate before release.
- Spanish UI has some untranslated technical labels; product content correctly falls back to recorded English content.
- Admin publication and image ordering need end-to-end browser verification. No separate product management model was introduced.

### Next safe work
1. Test same-variant filter semantics and category counts against an isolated MongoDB instance.
2. Scan QR output on a mobile device and verify deployed URLs with `APP_PUBLIC_URL` configured.
3. Visually review full/category/spec PDFs and load test large catalogues.
4. Finish complete SKU sitemap pagination, Spanish labels, and image reordering.
5. Run isolated MongoDB integration and real browser checks; inspect screenshots, accessibility, and mobile behavior.
