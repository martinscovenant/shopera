import { notFound } from "next/navigation";
import { StorefrontListingPage } from "@/components/storefront-listing-page";
import {
  getStorefrontCategoryBySlug,
  listStorefrontCategories,
  listStorefrontProducts,
} from "@/modules/catalogue/services/storefront";
import { getStorefrontMarketState } from "@/shared/storefront/market-context";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamic = "force-dynamic";

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const [category, categories, marketState] = await Promise.all([
    getStorefrontCategoryBySlug(slug),
    listStorefrontCategories(),
    getStorefrontMarketState(),
  ]);

  if (!category) notFound();

  const products = await listStorefrontProducts({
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
