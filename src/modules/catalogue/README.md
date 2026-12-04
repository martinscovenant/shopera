# Catalogue module

Owns product discovery data and its lifecycle:

- Categories support a parent/child hierarchy, stable unique slugs, display ordering and activation.
- Brands have unique slugs and optional descriptions and logo URLs.
- Products belong to an active category, may reference an active brand, and use the draft/active/archived lifecycle.
- Variants carry optional unique SKUs and barcodes plus flexible typed option values (for example size, colour or material).
- Product media is stored separately; a partial unique index permits at most one primary image per product.

Catalogue writes go through the services in `services/catalogue.ts` and are validated by `validation/catalogue-schemas.ts`. Products are archived rather than physically deleted so that future order and stock history can retain their references.

Prices are intentionally not stored on product or variant rows. Market-aware pricing and currency snapshots belong to the pricing and order domains.

Do not let other modules write directly to catalogue tables. Expose explicit service interfaces for cross-domain operations.
