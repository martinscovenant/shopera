import { notFound } from "next/navigation";
import { StorefrontListingPage } from "@/components/storefront-listing-page";
import { normalizeStorefrontSort } from "@/modules/catalogue/utils/storefront-sort";
import { getStorefrontMarketState } from "@/shared/storefront/market-context";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sort?: string }>;
}

export const dynamic = "force-dynamic";

export default async function CategoryPage({ params, searchParams }: Props) {
  const [{ slug }, query, marketState] = await Promise.all([
    params,
    searchParams,
    getStorefrontMarketState(),
  ]);
  const sort = normalizeStorefrontSort(query.sort);
  const storefront = await import("@/modules/catalogue/services/storefront");
  const [category, categories] = await Promise.all([
    storefront.getStorefrontCategoryBySlug(slug, marketState.selected),
    storefront.listStorefrontCategories(marketState.selected),
  ]);

  if (!category) notFound();

  const products = await storefront.listStorefrontProducts({
    market: marketState.selected,
    categorySlug: category.slug,
    sort,
  });
  const returnTo = sort === "newest"
    ? `/category/${category.slug}`
    : `/category/${category.slug}?sort=${sort}`;

  return (
    <StorefrontListingPage
      title={category.name}
      description={category.description ?? `Explore the ${category.name.toLowerCase()} collection at Shopera.`}
      products={products}
      categories={categories}
      market={marketState.selected}
      activeCategorySlug={category.slug}
      sort={sort}
      returnTo={returnTo}
    />
  );
}
