import { notFound } from "next/navigation";
import { StorefrontListingPage } from "@/components/storefront-listing-page";
import { getStorefrontMarketState } from "@/shared/storefront/market-context";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamic = "force-dynamic";

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const [storefront, marketState] = await Promise.all([
    import("@/modules/catalogue/services/storefront"),
    getStorefrontMarketState(),
  ]);
  const [category, categories] = await Promise.all([
    storefront.getStorefrontCategoryBySlug(slug, marketState.selected),
    storefront.listStorefrontCategories(marketState.selected),
  ]);

  if (!category) notFound();

  const products = await storefront.listStorefrontProducts({
    market: marketState.selected,
    categorySlug: category.slug,
  });

  return (
    <StorefrontListingPage
      title={category.name}
      description={category.description ?? `Explore the ${category.name.toLowerCase()} collection at Shopera.`}
      products={products}
      categories={categories}
      market={marketState.selected}
      activeCategorySlug={category.slug}
      returnTo={`/category/${category.slug}`}
    />
  );
}
