import { and, eq } from "drizzle-orm";

export interface QaCatalogueFixture {
  categoryName: string;
  productName: string;
  brandName?: string;
}

export async function retireQaCatalogueFixture(fixture: QaCatalogueFixture) {
  const [{ db }, { brands, categories, productVariants, products }] = await Promise.all([
    import("../../../src/shared/database/client"),
    import("../../../src/shared/database/schema"),
  ]);

  await db.transaction(async (transaction) => {
    const [product] = await transaction.select({ id: products.id })
      .from(products)
      .where(eq(products.name, fixture.productName))
      .limit(1);

    if (product) {
      await transaction.update(productVariants)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(productVariants.productId, product.id));
      await transaction.update(products)
        .set({ status: "archived", updatedAt: new Date() })
        .where(eq(products.id, product.id));
    }

    await transaction.update(categories)
      .set({ isActive: false, updatedAt: new Date() })
      .where(and(eq(categories.name, fixture.categoryName), eq(categories.isActive, true)));

    if (fixture.brandName) {
      await transaction.update(brands)
        .set({ isActive: false, updatedAt: new Date() })
        .where(and(eq(brands.name, fixture.brandName), eq(brands.isActive, true)));
    }
  });
}
