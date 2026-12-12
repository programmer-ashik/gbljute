# Implementation plan

The maintained [implementation roadmap](IMPLEMENTATION_ROADMAP.md) contains the phases, release gates, permissions, calculation rules and verification results. Its companion [database change plan](DATABASE_CHANGE_PLAN.md) covers migrations and rollback.

## Editorial catalogue template checkpoint — 2026-12-11

Implemented: admin-editable cover/overview/contact and subcategory hero, shared book/PDF page sequence, 2×2 product sheets, category-specific cover, additive API routes and schema. The public PDF and PDF QR now use `/api/v1/catalogue/export-pdf`; the prior `/pdf`, staff PDF and SKU sheet routes remain. No migration or existing record rewrite was required. The renderer needs `CHROME_EXECUTABLE_PATH`; Chrome sandboxing is on by default. Isolated 20-product integration and Chrome PDF pagination tests pass. Next verification: inspect actual desktop/mobile book and downloaded PDF with approved production images and compare against reference JPGs when supplied. No BOQ/RFQ or other phase work is included.
# Category media implementation plan — 2026-12-12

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
