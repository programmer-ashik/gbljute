# Implementation plan

The maintained [implementation roadmap](IMPLEMENTATION_ROADMAP.md) contains the phases, release gates, permissions, calculation rules and verification results. Its companion [database change plan](DATABASE_CHANGE_PLAN.md) covers migrations and rollback.

## Editorial catalogue template checkpoint — 2026-12-11

Implemented: admin-editable cover/overview/contact and subcategory hero, shared book/PDF page sequence, 2×2 product sheets, category-specific cover, additive API routes and schema. The public PDF and PDF QR now use `/api/v1/catalogue/export-pdf`; the prior `/pdf`, staff PDF and SKU sheet routes remain. No migration or existing record rewrite was required. The renderer needs `CHROME_EXECUTABLE_PATH`; Chrome sandboxing is on by default. Isolated 20-product integration and Chrome PDF pagination tests pass. Next verification: inspect actual desktop/mobile book and downloaded PDF with approved production images and compare against reference JPGs when supplied. No BOQ/RFQ or other phase work is included.
