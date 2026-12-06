import { assertLocalAdminAccess } from "@/shared/config/local-admin-guard";
import {
  activateProductAction,
  addProductMediaAction,
  archiveProductAction,
  createBrandAction,
  createCategoryAction,
  createProductAction,
  createProductVariantAction,
} from "../actions";

export const dynamic = "force-dynamic";

export default async function CatalogueAdminPage() {
  assertLocalAdminAccess();

  const {
    listActiveCategories,
    listActiveBrands,
    listCatalogueProducts,
  } = await import("@/modules/catalogue/services/catalogue");

  const [categories, brands, products] = await Promise.all([
    listActiveCategories(),
    listActiveBrands(),
    listCatalogueProducts(),
  ]);

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-kicker">SHOPERA / PRODUCT OPERATIONS</p>
          <h1>Catalogue</h1>
          <p className="admin-lead">Organise departments, brands and the products Shopera owns and sells.</p>
        </div>
        <div className="admin-stat">
          <strong>{products.length.toString().padStart(2, "0")}</strong>
          <span>Products in catalogue</span>
        </div>
      </div>

      <div className="admin-grid admin-grid-two">
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><p className="admin-kicker">01 / DEPARTMENTS</p><h2>Categories</h2></div>
            <span className="admin-count">{categories.length}</span>
          </div>
          <form action={createCategoryAction} className="admin-form">
            <label>Category name<input name="name" required maxLength={80} placeholder="e.g. Fashion & clothing" /></label>
            <label>URL slug <span className="admin-optional">Optional</span><input name="slug" maxLength={100} placeholder="Generated from category name" /></label>
            <label>Parent category
              <select name="parentId" defaultValue="">
                <option value="">Top-level category</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label>Description<textarea name="description" rows={2} maxLength={2000} placeholder="A short internal description" /></label>
            <label>Display order<input name="sortOrder" type="number" min={0} step={1} defaultValue={0} /></label>
            <button className="admin-button" type="submit">Create category</button>
          </form>
          <div className="admin-record-list">
            {categories.length === 0 ? <p className="admin-empty">No categories yet. Add your first department above.</p> : categories.map((category) => (
              <div className="admin-record" key={category.id}>
                <div><strong>{category.name}</strong><span>/{category.slug}</span></div>
                <span className="admin-record-meta">Order {category.sortOrder}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><p className="admin-kicker">02 / LABELS</p><h2>Brands</h2></div>
            <span className="admin-count">{brands.length}</span>
          </div>
          <form action={createBrandAction} className="admin-form">
            <label>Brand name<input name="name" required maxLength={100} placeholder="e.g. Atelier North" /></label>
            <label>URL slug <span className="admin-optional">Optional</span><input name="slug" maxLength={120} placeholder="Generated from brand name" /></label>
            <label>Logo URL <span className="admin-optional">Optional</span><input name="logoUrl" type="url" placeholder="https://…" /></label>
            <label>Description<textarea name="description" rows={2} maxLength={2000} placeholder="About this brand" /></label>
            <button className="admin-button" type="submit">Create brand</button>
          </form>
          <div className="admin-record-list">
            {brands.length === 0 ? <p className="admin-empty">No brands added yet. Brands are optional for products.</p> : brands.map((brand) => (
              <div className="admin-record" key={brand.id}>
                <div><strong>{brand.name}</strong><span>/{brand.slug}</span></div>
                <span className="admin-record-meta">Active</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="admin-panel admin-product-panel">
        <div className="admin-panel-heading">
          <div><p className="admin-kicker">03 / ASSORTMENT</p><h2>Add a product</h2></div>
        </div>
        {categories.length === 0 ? (
          <p className="admin-notice">Create at least one active category before adding products.</p>
        ) : (
          <form action={createProductAction} className="admin-form admin-product-form">
            <label>Product name<input name="name" required maxLength={160} placeholder="e.g. Everyday leather tote" /></label>
            <label>URL slug <span className="admin-optional">Optional</span><input name="slug" maxLength={180} placeholder="Generated from product name" /></label>
            <label>Category
              <select name="categoryId" required defaultValue="">
                <option value="" disabled>Select a category</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label>Brand <span className="admin-optional">Optional</span>
              <select name="brandId" defaultValue=""><option value="">No brand</option>{brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}</select>
            </label>
            <label>Status
              <select name="status" defaultValue="draft"><option value="draft">Draft</option><option value="active">Active</option></select>
            </label>
            <label className="admin-span-two">Description<textarea name="description" rows={3} maxLength={10000} placeholder="Product details, materials, fit and care information" /></label>
            <button className="admin-button" type="submit">Save product</button>
          </form>
        )}
      </section>

      <section className="admin-panel admin-product-panel">
        <div className="admin-panel-heading">
          <div><p className="admin-kicker">04 / PRODUCT RECORDS</p><h2>Current catalogue</h2></div>
          <span className="admin-count">{products.length}</span>
        </div>
        {products.length === 0 ? <p className="admin-empty">Products you create will appear here.</p> : (
          <div className="admin-product-list">
            {products.map((product) => (
              <article className="admin-product-card" key={product.id}>
                <div className="admin-product-overview">
                  <div><span className={`admin-status admin-status-${product.status}`}>{product.status}</span><h3>{product.name}</h3><p>{product.categoryName}{product.brandName ? ` · ${product.brandName}` : ""}</p></div>
                  <div className="admin-product-meta"><span>{product.variants.length} variants</span><span>{product.media.length} images</span></div>
                </div>
                {product.variants.length > 0 && (
                  <div className="admin-variant-list">
                    {product.variants.map((variant) => (
                      <div className="admin-variant-row" key={variant.id}>
                        <span>{Object.entries(variant.optionValues).map(([key, value]) => `${key}: ${value}`).join(" · ") || "Standard variant"}</span>
                        <span>{variant.sku || "SKU not set"}</span>
                        <span>{variant.isActive ? "Active" : "Inactive"}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="admin-product-tools">
                  {product.status === "draft" && (
                    <div>
                      <form action={activateProductAction}>
                        <input type="hidden" name="productId" value={product.id} />
                        <button className="admin-button" type="submit">Publish to storefront</button>
                      </form>
                      <p className="admin-help">Publishing requires an active variant, a product image and a price in the active Nigeria / NGN default price list.</p>
                    </div>
                  )}
                  <details className="admin-inline-details">
                    <summary>Add variant</summary>
                    <form action={createProductVariantAction} className="admin-form admin-inline-form">
                      <input type="hidden" name="productId" value={product.id} />
                      <label>SKU <span className="admin-optional">Optional</span><input name="sku" maxLength={64} placeholder="e.g. TOTE-ESP-M" /></label>
                      <label>Barcode <span className="admin-optional">Optional</span><input name="barcode" maxLength={80} /></label>
                      <label>Size<input name="size" maxLength={80} placeholder="e.g. Medium" /></label>
                      <label>Colour<input name="colour" maxLength={80} placeholder="e.g. Espresso" /></label>
                      <label>Material<input name="material" maxLength={80} placeholder="e.g. Leather" /></label>
                      <button className="admin-button" type="submit">Save variant</button>
                    </form>
                  </details>
                  <details className="admin-inline-details">
                    <summary>Add image URL</summary>
                    <form action={addProductMediaAction} className="admin-form admin-inline-form">
                      <input type="hidden" name="productId" value={product.id} />
                      <label>Image URL<input name="url" type="url" required maxLength={2048} placeholder="https://…" /></label>
                      <label>Alternative text<input name="altText" maxLength={255} placeholder="Describe the product image" /></label>
                      <label className="admin-checkbox"><input name="isPrimary" type="checkbox" /> Set as primary image</label>
                      <button className="admin-button" type="submit">Add image</button>
                    </form>
                  </details>
                  {product.status !== "archived" && (
                    <form action={archiveProductAction}>
                      <input type="hidden" name="productId" value={product.id} />
                      <button className="admin-text-button" type="submit">Archive product</button>
                    </form>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <p className="admin-footnote">Local development preview only. Production admin access remains disabled until customer and staff authentication is implemented.</p>
    </div>
  );
}
