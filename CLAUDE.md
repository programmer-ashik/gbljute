# GBL Jute website: project context for Claude

> Paste or reference this file at the start of a new Claude session ("Read ~/Desktop/gbljute-project-context.md first").
> To load it automatically, copy it into the project as `~/Desktop/ASHIK/gbljute/CLAUDE.md`.
> Last updated: 2026-12-19

## Working rules (always follow)
1. **Act as a senior web designer** and aim for a **European-grade B2B** standard: calm, high-trust, strong grid, lots of white space, clear typography, real proof only, accessible (WCAG AA), fast, mobile-first, GDPR-aware. No flashy gradients, stock clichés or hype copy.
2. **Read only the files the task needs.** Never scan the whole computer or the whole project. Start from the specific page or component and follow its imports.
3. **Don't build or change code until the user says "build"** (or clearly approves a specific step). Until then, discuss and plan only.
4. Work **one phase at a time**, and get the user's permission before starting the next phase.
5. Never invent prices, certifications, statistics, freight rates or tax rules.

## Business
- Handmade **jute and seagrass products** (bags, tote bags, rugs, seagrass home décor such as food buckets and planter shelves, jute home décor).
- Customers: **European B2B buyers first**. **B2C** (online shop) comes later, so build everything so B2C can be switched on without a rewrite.

## Project
- Path: `~/Desktop/ASHIK/gbljute` (monorepo)
  - `gbljute_front`: Next.js 15 (App Router), React 19, Tailwind 4, Redux Toolkit/RTK Query, Framer Motion, Fabric.js
  - `gbljute_backend`: Express + TypeScript + MongoDB (Mongoose)
  - `gbljute_adminDashboard`: React + Vite admin panel
- The repo's `AGENTS.md` holds the detailed technical spec, and `docs/FEATURE_GAP_ANALYSIS.md` records what already exists.
- Database: **MongoDB**. Hosting: **Hostinger** (it must run Node.js, so a VPS or a Node.js plan; still to be confirmed).
- Languages: **English, Spanish, Dutch, German, Arabic** (`en, es, nl, de, ar`). Arabic keeps the **left-to-right layout** everywhere, including the catalogue book reader; only text runs right-to-left (`unicode-bidi: plaintext`, see `globals.css`). Don't mirror layouts for Arabic.

## Design
- Keep the existing earthy palette and add a deep green:
  - canvas `#fbf9f5`, ink `#1a1a1a`, ink-muted `#5c574e`, sage `#8b9a7d`, sage-dark `#6d7c61`, jute `#c4a574`, sand `#e8dfd0`, line `#ddd4c5`
  - **forest `#1f3d2b`**, **forest-deep `#14271c`** (buttons, dark sections, hero, footer)
- Fonts: Inter (body), Plus Jakarta Sans (headings).
- 60/30/10 rule: mostly neutral, then text, then a small amount of accent colour.

## Feature decisions
### Prices and buyers
- FOB prices and calculators are visible **only to registered buyers the admin has approved**. The public sees products without prices ("Register to see wholesale prices").
- Buyer registration collects company, VAT/EORI, country and contact. The admin approves or rejects, and the buyer gets an email.

### Admin and staff
- Several staff accounts with **role-based permissions** that the admin assigns.

### BOQ / quote builder
- The client adds many products (standard and customized) to one **BOQ** and sends it as an RFQ.
- **CBM calculation:** carton CBM = L×W×H(cm) ÷ 1,000,000. Cartons = ceil(qty ÷ pcs per carton). Shows total CBM, weight, and **container fill** (20′ GP / 40′ GP / 40′ HC, plus an LCL suggestion). Always labelled as an estimate.
- **Carton options:** set by the admin per product (several options allowed). The client chooses one; **no custom carton sizes from clients**.
- **Ports:** the client picks a loading port; the admin manages ports and **port charges** in the admin panel.
- **Landed cost (FOB → warehouse):** the client enters their own freight (sea or air), insurance, duty, clearance, inland transport and other costs. Air chargeable weight = max(actual, volumetric). VAT is shown separately (reclaimable for businesses). Shared costs are split per product by CBM.
- Product fields: FOB price, MOQ, pcs per carton, carton size, carton weight, HS code.

### Customization (micro-customization)
- The admin ticks **"Customizable"** on a product and chooses which **modules** are open:
  - Size, Colour, Material/finish, Parts (handles, lining, zipper), Print/logo (with a 2D mockup), Template, Attachment (own design or photo), Requirement text, Proposal price.
  - "All modules" lets the client customize everything.
- Presets: **Jute bag** = all modules. **Seagrass** (food bucket, planter, shelves) = colour + requirement text + proposal price. **Jute rug** = size + colour + attachment + text + proposal price.
- **Print/finish options** come from an admin-managed list (laminated, unlaminated, logo only, screen print, embroidery…) and always include an **"Other" text field**.
- A **system estimate** appears only where the admin has set pricing rules; otherwise it shows "Price on request".
- The client can enter a **proposal (target) price**.
- The admin sees **badges** for which parts were customized, plus the files, specs, system price and client price, then enters their own price.
- 2D mockup first; 3D later.

### RFQ / quotation flow
- An RFQ goes to **both email and the admin dashboard**.
- **Negotiation allowed:** client proposes → admin quotes → client counters → accept. Every round is saved as a version.
- Status: New → In review → Quoted → Negotiating → Accepted → Sample → Order.
- Extras approved: **sample orders**, **one-click re-order**, a **design approval step** before production, and a **message thread per BOQ**.

## Roadmap (one phase at a time, with permission before each)
All six phases are built and on staging (2026-12-19). None is on `main` yet, so the live site has none of them.
1. **Home page redesign** (done; on staging, not yet on main)
2. Security fixes + approved-buyer price lock (server-side) (done; on staging, not yet on main)
3. Staff roles and permissions (done; on staging, not yet on main)
4. Customization modules + BOQ fix (two configurations of the same product must not overwrite each other) (done; on staging, not yet on main)
5. Ports, carton options, landed-cost upgrade (done; on staging, not yet on main)
6. Negotiation, versioned quotes, samples, design approval, messages (done; on staging, not yet on main)

## Home page redesign: status
- **Done.** Committed on 2026-12-18 (`bf50694`, fix `913545c`); the earlier "reverted on disk" note was out of date.
- Colour swatches on a tote mockup and a quick CBM/container estimator added on 2026-12-19 (`9733688`).
- **On staging, not yet on `main`** (the live site still has the old page).
- Sections in order: hero (CMS banners, portrait banners on phones, two buttons, highlights strip) → services ("why buyers source with us") → product families grid from categories → 5-step process on forest → customization with the colour preview → product rail → tools with the container estimator and a link to the full calculator → catalogue band (flip-book, PDF) → certificates and partners (one credentials section) → journal (blog) → final CTA band on forest-deep.
- Colour preview: uses real colour options from customizable products when there are at least three with a hex code, otherwise six example colours labelled as a preview.
- Estimator: uses the admin's container settings and the shipment planner's maths (`utils/shipping.ts`); labelled as an estimate.
- Files: `gbljute_front/src/views/HomePage.tsx`, `src/i18n/home.ts` and `src/i18n/homeInteractive.ts` (copy for 5 languages; es, nl, de and ar are drafts for native review), `src/components/home/ColourPreview.tsx`, `src/components/home/CbmEstimator.tsx`, `app/page.tsx` (passes categories), `app/globals.css` (forest colours).
- Old page bugs fixed: red certificate background (`bg-red-400`) and partner logos forced to `min-h-[460px]`.
- Still to do: a visual check on phone and desktop, and native review of the translations.

## Local environment notes
- macOS 12: nvm's Node v26 crashes. Use **Node 20 LTS** (`nvm install 20 && nvm use 20`).
- Git needs Apple's developer tools: run `xcode-select --install`.
- `gbljute_front` needs `npm install` before `npm run dev`.

## Open questions
- Hostinger plan type (VPS or a Node.js-capable plan)?
