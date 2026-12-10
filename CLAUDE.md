# CLAUDE.md — 100% Jute & Natural Fiber Export Platform

## 0. Strict Design Preservation Rule (CRITICAL)
- The website's existing visual design, layout structure, typography, color palette, spacing, header/footer aesthetic, and responsive UI components are **FINALIZED and LOCKED**.
- **Do NOT redesign, restyle, or alter existing visual design tokens or layouts** unless explicitly instructed for a specific new control.
- When adding new features, integrate them cleanly using the existing design system, components, and styling patterns so new functionality feels native to the current site.

## 1. Business Vision & Market Scope
- **Core Business:** Exporting **100% jute**, **seagrass**, and **natural fiber** products from Bangladesh to **Europe**.
- **Launch Strategy:** Start with **B2B in Spain** (importers, wholesalers, retailers, hospitality, and interior buyers) and scale smoothly to **B2C across Europe**.
- **Modes & Localization:** Support `B2B_RFQ` workflows first and `B2C_DIRECT` later, with multi-language readiness starting in **Spanish (`es`)** and **English (`en`)**, currency switching (`EUR` / `USD`), Incoterms switching, and metric units (`cm`, `kg`, `CBM`).

## 2. Product Line & Categories
Support independent catalog attributes and customization rules across:
1. **Bags**
2. **Tote Bags**
3. **Rugs** (jute, seagrass, braided/woven variants)
4. **Seagrass Home Decor** (baskets, planters, storage, accents)
5. **Jute Made Home Decor** (decor, organizers, tableware, accents)

## 3. Core & Advanced Dynamic Features

### A. Dynamic E-Catalogue, QR Book-View PDF & Marketer Pricing
- Filterable, searchable SKU catalog with dimensions, weight/GSM, weave/material, MOQ, dynamic lead time, HS code, packaging notes, and care instructions.
- **QR Code -> Book-View PDF:** QR routes open a book-view / flipbook catalog and support viewing/downloading a print-ready PDF catalog synced with live SKU data.
- **Marketer Instant Pricing:** Marketers can look up or share instant SKU prices/tiers for clients while protecting internal factory costs and margins.
- **Sampling & Spec Sheets:** Support single-product spec sheets and sample/swatch requests.

### B. Multi-Product BOQ, Micro-Customization, Design Upload & Dyeing
- Allow selecting **multiple products** (e.g., 2+ items) in a single BOQ and applying **independent, category-specific micro-level customization** per item (dimensions, handles/straps/lining/closure for bags & totes; shape/dimensions/weave/GSM/finish for rugs; shape/dimensions/set/handles/lids/liners for seagrass & jute home decor).
- **Custom Design Upload:** Allow uploading reference design photos/logos/artwork per customized item with placement selection and preview.
- **Dyeing Selection:** Support natural vs. dyed color/swatch selection per item/part with associated dyeing cost rules.

### C. CBM, FOB, Flight Freight, Country Charges, VAT/Tax & Profit Engine
- **Adjusted Item FOB:** Compute `baseFobPrice + dyeingCost + customizationCost` per item/quantity.
- **CBM & Cargo Math:** Calculate per-carton and total **CBM** (`(L * W * H) / 1,000,000` in cm), carton/pack counts, container fill estimates, and air/flight chargeable weight (actual vs. volumetric weight).
- **Country Export Charge, VAT/Tax & Incoterms:** Apply selected country export/shipping/arrival charges (defaulting to **Spain**, extensible to other countries), Incoterms/currency options, and configured **VAT/tax rates** to display subtotal, export/freight charges, tax amount, and indicative total.
- **Profit & Margin View:** Calculate **flight (air freight)** / freight estimates, **landed cost**, and **profit/margin** figures. Keep internal factory cost and admin net profit strictly gated by role permissions so buyer views only see permitted indicative/resale profit figures.

### D. RFQ, Quotation Revision, Payment Milestones & Buyer Import Hub
- Clients review approximate pricing and calculations in their BOQ and submit a **Request for Final Quotation (RFQ)**.
- Admins review RFQs, adjust final prices/lead times/payment milestones/terms, track quote revisions, and issue a **Final Quotation**.
- Buyers can check import progress in one place: calculations, quotation status & history, split-order/shipment details, pre-shipment QC records, export/import documents (PI, commercial invoice, packing list, shipping docs), order milestones, and repeat orders from saved specs.

## 4. Engineering & Collaboration Rules for Claude
1. **Inspect & Preserve Design First:** Inspect existing files, components, styles, and routes before editing; preserve existing UI design and layout.
2. **Plan Before Coding:** Outline the data model, API/service flow, and edge cases concisely before implementing new modules.
3. **Centralize Business Math:** Keep all pricing, dyeing, customization, CBM, volumetric weight, FOB, flight freight, country export charge, VAT/tax, landed cost, and profit formulas in dedicated, testable domain/service modules—never scattered across UI components.
4. **Enforce Access & State Safety:** Validate inputs, enforce role-based access on internal cost/margin data, and guard RFQ/order/revision state transitions explicitly.
5. **Incremental Delivery:** Deliver one module or phase at a time with clear testing/verification steps.
# E-Catalogue Ideas & Architecture — 100% Jute & Natural Fiber Export

## 1. Context & Tech Stack
- **Stack:** Next.js + React (Frontend) + Express.js (Backend API & Business Logic).
- **Business Scope:** Exporting **100% jute**, **seagrass**, and **natural fiber** products from Bangladesh to **Europe** — launching with **B2B in Spain** and scaling to **B2C across Europe**.
- **Product Categories:**
  1. `bags` (Bags)
  2. `tote-bags` (Tote Bags)
  3. `rugs` (Rugs — jute, seagrass, braided/woven variants)
  4. `seagrass-home-decor` (Seagrass Home Decor)
  5. `jute-home-decor` (Jute Made Home Decor)
- **Design Rule:** Preserve the existing website UI design, layout, colors, and typography; add new e-catalogue and quote capabilities cleanly around existing patterns.

---

## 2. Automatic Category-Wise Catalog & QR -> Rugs Flow
- **Single Source of Truth (`category` slug):** Every product saved via Express API / Admin panel stores a canonical `category` slug (`bags`, `tote-bags`, `rugs`, `seagrass-home-decor`, `jute-home-decor`).
- **Automatic Placement:** Catalog listings, category tabs, and QR category views query products dynamically by `category` so adding a new product automatically places it under its matching category without duplicate manual setup.
- **QR Scan -> Category View -> Rugs Filter:**
  - Scanning a QR code opens a catalog or category view (e.g., `/catalog?qr=spain-b2b&cat=rugs` or `/catalog?qr=spain-b2b`).
  - Clicking **Rugs** updates the active category/query (`?category=rugs`) and renders all **Rugs** products in the dynamic e-catalogue.

---

## 3. Core E-Catalogue Features
- **QR Code -> Book-View PDF:** QR entry opens a book-view / flipbook catalog and supports viewing or downloading a print-ready PDF catalog synced with live SKU data (optionally filtered to the active category like `rugs`).
- **Marketer Instant Pricing:** Marketers can look up or generate shareable SKU pricing/tier views for clients while keeping internal factory costs and sensitive margins protected.
- **Technical Specs & Trust Metadata:** Show SKU code, dimensions (`cm`), weight/GSM, weave/material, MOQ, lead time, HS code, packaging notes, and care instructions.
- **Sampling & Spec Sheets:** Allow buyers to download a single-product spec sheet or request a sample/swatch kit.

---

## 4. Unique Ideas for This E-Catalogue
1. **QR & Marketer Attribution Tracking (`?qr=...&mkt=...`):** Track which QR code or marketer link brought a buyer in, which categories (such as `rugs`) get the most views, and which SKUs move into BOQ/RFQ.
2. **Category-Scoped PDF / Book-View Export:** Let buyers view or export either the full catalog or only the currently selected category (for example, all `rugs` SKUs) as a clean book-view/PDF.
3. **Side-by-Side SKU Comparison Drawer:** Let buyers pick 2–4 items (such as different rugs or tote bags) to compare dimensions, GSM/weight, MOQ, and indicative FOB price side by side before adding to BOQ.
4. **Room & Space Scale Hints:** Show practical room/table size context for rugs and home decor alongside exact `cm` measurements and carton/CBM packing details.
5. **Currency, Unit & Mode Toggle (`EUR`/`USD`, `cm`/`kg`, `B2B_RFQ` -> `B2C_DIRECT`):** Support Spanish (`es`) and English (`en`) readiness while keeping data structures compatible with future EU B2C checkout.

---

## 5. Suggested Next.js + Express Module Layout
- **Express Backend (`server/`):**
  - `routes/catalog.routes.js` — public/marketer catalog queries, category filtering (`?category=rugs`), QR/marketer tracking, and PDF/spec data endpoints.
  - `controllers/catalog.controller.js` — filtering, pagination, and attribution logging.
  - `services/catalog.service.js` — category normalization, pricing tier resolution, and catalog aggregation.
- **Next.js / React Frontend (`src/` or `app/`):**
  - `app/catalog/page.tsx` (or `pages/catalog.tsx`) — dynamic catalog entry reading `qr` and `category` params.
  - `components/catalog/CategoryTabs.tsx` — category selector (`All`, `Bags`, `Tote Bags`, `Rugs`, `Seagrass Home Decor`, `Jute Made Home Decor`).
  - `components/catalog/BookViewCatalogModal.tsx` — book-view / flipbook & PDF export view synced with active items.
  - `components/catalog/CompareDrawer.tsx` — side-by-side SKU comparison before adding to BOQ.