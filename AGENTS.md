# AGENTS.md — Existing Website Enhancement Instructions for Codex

## Mission and operating rules
You are working in an **existing, functioning website repository**. Extend it into a premium, B2B-first sustainable jute/seagrass export platform with a dynamic e-catalogue, buyer BOQ/RFQ experience, export intelligence, marketer attribution, and EU B2C-ready foundations. **Do not rebuild the website or replace its stack.** Inspect the repository before making changes. Existing frontend, Express API, database, authentication, admin UI, and design conventions are authoritative; the stack may differ from assumptions below.

This document defines target behavior, not proof that features already exist. Do not claim features are implemented until code, tests, and UI prove it. Do not invent business prices, tariffs, certifications, freight quotes, or shipping capacity. Do not silently change existing APIs, URLs, database identifiers, or user roles.

### Owner decisions (2026-12-18) — these override any conflicting text below
1. **Languages:** `en`, `es`, `nl`, `de`, `ar` are all live and working. Every new UI string, CMS field and PDF needs all five. For Arabic, only the **text** runs right-to-left; the page **layout is not mirrored** (header, grids, navigation and controls keep the LTR layout).
2. **Prices:** the public sees no prices. FOB prices and calculators are visible only to buyers the admin has approved. **Marketer pricing tiers and the marketer workspace are deferred to a later phase.**
3. **Landed cost:** the **buyer enters their own** freight (sea or air), insurance, duty, clearance, inland transport and other costs. The system calculates CBM, cartons, container fill, air chargeable weight and the per-product split, and shows VAT separately. A server-configured freight/duty/VAT rate engine is deferred.
4. **Images:** all product and catalogue images use a **4:5 aspect ratio**. Keep it consistent in every new or changed view.
5. **Current priority:** the **home page** comes first. Check responsiveness on mobile, tablet and desktop first, then image ratios. Do not change the visual design without the owner's confirmation.

### Required first action: repository audit
1. Read package manifests, README, route structure, API controllers/services, database models/migrations, authentication/authorization, admin pages, catalogue pages, UI primitives, tests, and environment configuration. Identify actual stack (potentially Next.js/React + Express + MongoDB) rather than assuming it.
2. Inventory existing functionality and map every requested capability to **reuse / extend / create**. Identify duplicated models, naming conflicts, data quality risks, and existing product/category behavior.
3. Create or update `docs/FEATURE_GAP_ANALYSIS.md` and `docs/IMPLEMENTATION_PLAN.md` with current state, phased tasks, affected files, schema changes, endpoint contracts, permissions, dependencies, tests, migration/backfill/rollback strategy, and acceptance criteria.
4. Present the plan and request approval **before destructive migrations, breaking API changes, replacing architecture, or adding paid external services**. Safe additive work may proceed when explicitly authorized.
5. Follow existing coding style, naming, TypeScript patterns, validation, logging, tests, and deployment workflows. Prefer incremental PR-sized changes; keep existing routes and features working.

## 1. Product taxonomy and automatic placement
Seed (idempotently) five primary families, with these **stable canonical slugs**:
- Bags: `bags`
- Tote Bags: `tote-bags`
- Rugs: `rugs` (jute, seagrass, braided, woven; shapes and runners)
- Seagrass Home Decor: `seagrass-home-decor` (baskets, planters, storage)
- Jute Made Home Decor: `jute-home-decor` (organizers, tableware, accents)

Categories are database-driven, with name, slug, parent, description, images, sort order, publication state, localized SEO fields, and category-specific attribute schema. Support subcategories and optional secondary category assignments. Each product has one primary category and zero or more secondary categories; each sellable variant has a unique immutable SKU. Do not duplicate product records for placement. Parent category queries include descendants without duplicate SKUs. On product create/update/import/publish/archive/category change via **admin or Express API**, update catalogue queries, counts, search indexes and caches atomically or via reliable outbox/retry. Never expose drafts or archived items. Protect existing category links; implement redirects on slug changes. Validate category hierarchy and prevent cycles. Include migration/backfill and idempotent seed tests.

## 2. Flexible product information management
Model products separately from sellable variants and category attribute definitions. Required searchable/filterable attributes where applicable: material/weave, color, shape, dimensions in cm, thickness, weight in kg, GSM (only for relevant products), MOQ, lead time, HS code, care instructions, packaging, carton dimensions/weight, country of origin, images/videos, customizable options, production capacity, sample availability, and verified certificates. Distinguish **required, optional, variant-defining, filterable, and buyer-visible** attributes. Store canonical measurements in metric; validate units and ranges. Support draft/published/archived lifecycle, bulk CSV import with dry-run/validation/error report, version history, and safe media management. Use appropriate DB indexes, pagination, and server-side filtering.

## 3. European-grade dynamic e-catalogue, flipbook and QR
- Responsive category navigation, breadcrumbs, searchable catalogue, dynamic filters and sorting, SKU detail pages, gallery, technical tear sheet, comparison drawer (2–4 SKUs), sample/swatch request, and relevant room/space scale guidance clearly labeled illustrative.
- Stable deep links such as `/catalogue?category=rugs` (adapt to existing routes), including directly navigable category/variant links. Persist filters in URL. Respect unpublished/hidden items.
- Mobile-friendly **book-view/flipbook** with accessible page controls, reduced-motion fallback, keyboard support and ordinary paginated alternative. Generate print-ready PDF for full catalogue or selected category from the same canonical product query. Offer server-side generation for large catalogues; preserve versioned snapshots for issued PDFs, and distinguish live catalogue vs saved edition. Include QR to flipbook, category, product, and campaign landing page; test scannability on mobile.
- Generate QR links with validated campaign identifiers, e.g. `?qr=<code>&mkt=<marketer>`, using opaque identifiers, not secrets. Attribute visits, category/SKU views, BOQ additions, and RFQ submissions to campaigns where consent permits. Support first/last-touch attribution windows, UTM parameters, bot filtering, deduplication, reporting, and deletion/retention policies. Never leak private buyer details in public campaign links.
- Language support initially `en` and `es`; localized slugs/metadata where feasible, fallback to English. Display EUR/USD with a rate source, timestamp, rounding policy, and explicit indication of estimates. Store quote currency and locked rate snapshot. Canonical measurements cm/kg/CBM.

## 4. Role-based pricing and information security
Three buyer-facing modes: **Price Hidden**, **Buyer Indicative FOB**, and **Marketer Instant Pricing Tiers**. Price visibility must be enforced in API responses and generated PDFs, not merely hidden in UI. Factory cost floors, cost breakdowns, approval thresholds, and internal net margins are **server-only, strictly RBAC-gated**. Never ship cost floors in public payloads, HTML hydration, browser storage, logs, or client bundles. Shareable marketer/client price links must be signed or opaque, scoped to price list/audience, expiring, revocable, auditable, and resistant to guessing. Protect against unauthorized enumeration and price manipulation. Support approval gates and currency/Incoterm-aware quote snapshots.

## 5. Multi-product BOQ with micro-customization
Implement a BOQ basket that can contain multiple distinct products/variants, each independently configured. Save drafts (guest with safe temporary ID; signed-in server-side), merge on login carefully, clone items, reorder, export and revise. Every line item records SKU, quantity, customization specification, selected options, uploaded artwork references, pricing assumptions, packaging and freight inputs, and immutable snapshot when submitted.

**Bags and tote bags:** L × W × gusset, handle/strap material and dimensions, lining, closure, print/embroidery/woven-label method, logo position, print area, packaging.
**Rugs:** rectangle/round/runner, dimensions, weave/pattern, thickness/GSM, border/tassels, backing/non-slip finish.
**Seagrass and jute decor:** shape, dimensions/set quantity, handles/lids/liners, finish, color accents.
**Dyeing:** natural vs dyed, Pantone/swatch reference, part-level accents, minimum dye lot, setup charges, color approval and lead-time effects.

Offer a live 2D preview where technically feasible using layered templates, with a clear **illustrative preview** disclaimer; do not promise photorealistic or manufacturing-accurate output. Artwork upload per BOQ line: secure object storage, signed URLs, allowlisted types, size limits, malware scanning where supported, access control, retention policy, and manual placement review. Do not automatically publish buyer artwork. Price customization through configurable versioned rules, not arbitrary frontend formulas. Surface missing/unsupported combinations and request manual review.

## 6. Centralized pricing, freight, tax and profit engine
Build a **server-side, versioned calculation service** with decimal-safe monetary arithmetic, explicit currency, input validation, and test fixtures. Client displays calculations but cannot determine authoritative prices.

Base indicative formula: `adjusted_unit_FOB = base_unit_FOB + customization_unit_cost + dyeing_unit_cost`, plus separately itemized one-time setup, sample, tooling, packaging or other applicable fees. Avoid double counting and define which charges are included in FOB. Support MOQ tiers, quantity breaks, scrap/yield factors when approved, and quote overrides with audit trail.

**Packing/CBM:** `carton_CBM = length_cm * width_cm * height_cm / 1_000_000`; total cartons = `ceil(units / units_per_carton)` unless mixed-carton packing is modeled explicitly. Total volume uses actual carton counts. Calculate gross weight, Euro-pallet loading estimates, and 20ft/40ft/40ft HC utilization using **configurable effective internal dimensions, weight limits, stacking rules, and utilization factors**; never equate pure volume percentage with a guaranteed load plan. Mark as estimates requiring logistics validation.

**Air cargo:** chargeable weight = `max(actual_gross_kg, volumetric_kg)` with carrier/service-specific configurable divisor and rounding; no universal divisor hardcoded.

**Destination charges:** country and route configuration, default destination Spain; quote by mode FOB/CIF/DDP with explicit cost responsibilities and insurance, handling, clearance, customs, duty, and last-mile assumptions. Do not add freight/duties to FOB indiscriminately. Incoterms determine responsibility, not an automatic legally binding delivered price. Support split air/sea shipments with independently itemized quantities, charges, timelines and totals; prevent quantity mismatch.

**VAT/IVA:** configure applicable country/product/tax treatment and effective dates; Spain standard IVA may be **21% where applicable**, but rates/exemptions, import VAT treatment, recoverability, B2B reverse charge, duties and tax base vary. Do not hardcode 21% as universally applicable or assume VAT is a permanent buyer cost. Display taxable base, duty, VAT, recoverable vs nonrecoverable assumptions, and landed cash outlay separately. Require administrator validation of tax rules and show estimate timestamp/disclaimer.

**Profit:** buyer view calculates resale revenue, landed cost, gross profit, gross margin % (`profit / revenue * 100`), and markup % (`profit / cost * 100`) with zero-denominator safeguards and explicit tax recoverability. Internal view uses permission-protected factory costs and export net margin, factoring approved overheads, commissions, financing, and logistics. Never expose internal profit to buyers or marketers.

All indicative calculations must show assumptions, currency conversion rate/date, freshness, and **Not a final quotation** label. Preserve inputs and pricing-rule version on submitted BOQ and issued quote.

## 7. BOQ → RFQ → quotation lifecycle
State machine: `DRAFT → SUBMITTED → UNDER_REVIEW → QUOTED → ACCEPTED`, with `REVISION_REQUESTED`, `REJECTED`, `EXPIRED`, `CANCELLED`, and optionally `CONVERTED_TO_ORDER`. Enforce permitted transitions, actor permissions, audit events and timestamps. Buyer submits BOQ as RFQ with company/contact/shipping destination/terms, attachments and consent. Admin reviews, adjusts prices/lead times/payment schedules/Incoterms, issues versioned final quotation and PDF with expiry, and exposes secure buyer quote portal links. Preserve revision history and buyer acknowledgements. Support negotiation notes, email notifications, internal assignments, and optional approval workflows for low-margin or high-risk quotes. Never overwrite accepted quote snapshots.

## 8. Buyer import hub, samples, production and documents
Buyer dashboard: saved BOQs, RFQs, quotes, sample/swatch kit requests, courier tracking, accepted orders, production milestones, split shipments, payment schedule, and one-click repeat order **using historical specs but recalculating current price/availability**. Production timeline may include sample approval, raw materials, weaving/dyeing, stitching/finishing, QC, packing, dispatched, port departure, arrival. Buyer-visible PSI evidence may include photos/videos and structured checks for dimensions, color, moisture, stitching, labeling and packaging, with reviewer identity, timestamp and approval state. Do not assert QC completion without evidence.

Document vault: PI, commercial invoice, packing list, B/L or AWB, certificate of origin, relevant certificates and inspection reports. Support document types, versioning, uploader, access permissions, secure download links, optional expiry and audit log. Separate internal-only and buyer-visible documents. Payment milestones are records of obligations/status; do not claim money received without payment-provider/accounting confirmation.

## 9. Extraordinary differentiating capabilities (prioritized, not speculative promises)
1. **Digital Material & Swatch Library:** photographed swatches, weave, composition, approved dye references, MOQ, dye lot and availability; add samples to BOQ.
2. **Design-to-BOQ Workspace:** per-line annotated reference artwork, placement zones, approval comments, preview revision history, reusable buyer design presets.
3. **Smart Feasibility Guardrails:** rule engine flags unsupported dimensions, incompatible weave/finish, below-MOQ dye runs, packaging mismatch, production capacity conflicts; suggests alternatives without silently altering selections.
4. **Landed-Cost Scenario Studio:** compare FOB/CIF/DDP, air/sea/split, EUR/USD, quantity tiers and destination assumptions side by side; save/share approved scenario snapshots.
5. **Carton/Container Visual Load Planning:** optional illustrative 2D/3D load visualization based on validated carton dimensions, stackability and weight limits; explicit engineering/logistics verification requirement.
6. **QR-Linked Digital Product Passport Readiness:** per-SKU provenance, material breakdown, care/repair guidance, batch/lot reference, validated certifications, and traceability events. Do not claim EU DPP compliance without applicable rules and verified data.
7. **Marketer Workspace:** assigned campaigns, QR assets, attributed leads, approved shareable price lists, RFQ funnel, commission rules and payout statuses; prevent marketer access to factory costs or other marketers' private leads.
8. **Buyer Trust Center:** factory capability, manufacturing process, verified certifications, test reports, sampling policy, transparent lead-time methodology and dated compliance evidence; never fabricate environmental or certification claims.
9. **Reorder Intelligence:** duplicate accepted BOQ configurations, compare historical vs current prices/lead times, flag discontinued variants and changed specifications before resubmission.
10. **RFQ Quality Assistant (optional):** identify missing measurements, artwork, Incoterm or destination details; produce editable clarification checklist. Do not auto-approve prices or send binding quotations.
11. **Catalogue Personalization:** generate buyer-specific, time-limited catalogue selections with only authorized prices and localized content; snapshot PDFs and track consented engagement.
12. **Operational Alerting:** low-margin quote approval, expiring quotations, overdue sample approvals, missing documents, delayed milestones and stale freight/tax tables; notifications must be configurable and deduplicated.

## 10. B2B-first, EU B2C-ready boundaries
Support `B2B_RFQ` initially; design feature flags and shared product/variant/inventory/price entities for later `B2C_DIRECT` and optional `HYBRID`. Do not enable unfinished checkout. Keep wholesale RFQ, private price lists and retail cart/payment separate at the workflow layer. Plan localized EU checkout, shipping zones, returns, consumer rights, GDPR/ePrivacy, VAT OSS/IOSS as applicable, EU product safety/GPSR obligations, accessibility, and payment provider integration; confirm legal requirements before asserting compliance. `en`/`es` first; EUR/USD initially. Do not assume all EU markets have identical rules.

## 11. Suggested domain model (adapt to existing models)
`Category`, `CategoryAttribute`, `Product`, `ProductVariant`, `ProductMedia`, `MaterialSwatch`, `Collection`, `PriceList`, `PricingRuleVersion`, `ExchangeRateSnapshot`, `FreightRateSnapshot`, `TaxRuleVersion`, `Campaign`, `QRCode`, `AttributionEvent`, `Marketer`, `BuyerOrganization`, `BuyerUser`, `BOQ`, `BOQLine`, `BOQRevision`, `RFQ`, `Quotation`, `QuotationRevision`, `SampleRequest`, `DesignAsset`, `Order`, `Shipment`, `ProductionMilestone`, `QCInspection`, `ExportDocument`, `PaymentMilestone`, `AuditEvent`, `CommerceSettings`.

Use existing DB conventions and avoid needless entity proliferation. Establish IDs and foreign keys/references, immutable issued-document snapshots, soft deletion, ownership and tenant/organization scoping. Include database uniqueness/indexes, data retention, migration/backfill and rollback. Document actual schema after audit.

## 12. API and UI expectations
Prefer existing route style. Candidate endpoint families (not mandatory exact paths): `/categories`, `/products`, `/variants`, `/catalogue`, `/catalogue/pdf`, `/qr`, `/campaigns`, `/pricing/estimate`, `/freight/estimate`, `/tax/estimate`, `/boqs`, `/rfqs`, `/quotations`, `/samples`, `/materials`, `/shipments`, `/inspections`, `/documents`, `/analytics`. Distinguish public, buyer, marketer, staff and admin APIs. All write endpoints validate input and authorization; use idempotency keys for quote submission and document generation where needed. Apply rate limits and spam prevention to public forms. No secrets in URLs or client bundles. Secure upload/download and PDF/QR generation against injection, path traversal, SSRF, and unauthorized access.

UI should preserve existing design system and be responsive/accessibility-tested. Build discoverable catalogue/filtering, SKU detail and comparison, BOQ builder with per-line customizer, pricing/landed-cost scenario panel, sample request, RFQ review, buyer portal, marketer portal, admin product/pricing/rules/quotes dashboard, export document vault. Use loading/empty/error states, optimistic updates only where safe, and meaningful validation. No decorative buttons without real behavior.

## 13. Quality, privacy, auditability and observability
- Server-side RBAC/ABAC and organization ownership checks; least privilege; protect costs, PII, artwork and documents.
- Consent-aware attribution, GDPR-oriented data subject access/deletion, retention, cookie preferences and analytics opt-out. Avoid fingerprinting or covert tracking.
- Monetary precision, deterministic calculations, quote snapshot reproducibility, exchange/freight/tax rate timestamps and approval logs.
- Structured logging with correlation IDs and redaction; audit changes to prices, costs, quotes, permissions, tax rules and document visibility.
- Tests: taxonomy assignment/reassignment, category descendant deduplication, publication rules, pricing secrecy, currency rounding, MOQ, CBM, container estimates, chargeable air weight, Incoterm scenarios, VAT treatment, profit math, split shipments, quote transitions, access control, QR attribution and PDF consistency.
- Run repository-supported lint, typecheck, unit/integration tests and production build. Add e2e tests for admin SKU creation → category appearance → multi-line BOQ → RFQ → final quote.

## 14. Delivery sequence and checkpoints
**Phase 0 — Audit and plan:** inventory existing code, gap analysis, migration plan, permissions matrix, UI flows, pricing/tax assumptions; request approval for risky changes.
**Phase 1 — Catalogue foundation:** categories, attributes, SKU variants, automatic placement, search/filter, catalogue UI, product specs, tests.
**Phase 2 — Catalogue distribution:** QR/deep links, accessible flipbook, PDF snapshots, localization, comparison, sampling, attribution.
**Phase 3 — BOQ and customization:** per-line customizer, artwork, dyeing rules, saved BOQs, feasibility checks, price visibility controls.
**Phase 4 — Export intelligence:** versioned FOB/pricing, CBM, packing/container, air freight, country/Incoterm/tax scenarios, margins, split shipments.
**Phase 5 — RFQ and buyer operations:** RFQ states, quotation revisions, approvals, buyer portal, documents, production/QC/sample tracking, reorder.
**Phase 6 — Differentiators and hardening:** marketer workspace, material library, digital passport readiness, scenario studio, analytics, performance/security/accessibility; B2C foundation behind flags.

For each phase: state exact affected files and migrations, implement in small reviewable increments, update docs, run tests, provide screenshots or UI walkthrough where feasible, summarize completed vs deferred work, and request confirmation before next major phase. Do not present all phases as complete after implementing only scaffolding.

## 15. Definition of done
- All five canonical families appear in admin and public catalogue with no duplicated products.
- Admin/Express SKU create/update/reassign/publish actions reflect correctly in category pages, search and PDFs after documented cache policy.
- Category-specific product attributes, variants and technical specs are accurate and validated.
- QR links open mobile catalogue/selected category, with privacy-respecting campaign attribution.
- PDF flipbook/export and SKU tear sheets match the correct product snapshot and price visibility.
- 2–4 item comparison and sample/swatch request work end to end.
- BOQ supports multiple independently customized products, uploaded designs, dyeing options, saved revisions and submission.
- Calculations are reproducible, properly rounded, transparent about assumptions, and never leak factory cost.
- Spain is a configurable destination default; tax and freight are not misrepresented as binding or universally applicable.
- RFQ → reviewed quote → buyer acceptance, revisions, QC milestones and export documents work with authorization and audit history.
- Existing website routes, features and styling still work; security, accessibility, test and build checks pass.

## Codex response protocol
At the start, **inspect the actual repository and report findings**. Do not assume missing features or start a rewrite. Produce `docs/FEATURE_GAP_ANALYSIS.md` and `docs/IMPLEMENTATION_PLAN.md`, then summarize Phase 1 scope and ask for approval if any major migration or architectural change is required. For subsequent changes, report: files changed, migrations/commands, tests run/results, feature flags, security considerations, known gaps, and next step. Never claim external services, legal compliance, production freight rates, certifications or completed UI integrations without verification.
