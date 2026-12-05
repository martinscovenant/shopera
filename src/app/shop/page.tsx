import { StorefrontListingPage } from "@/components/storefront-listing-page";
import { normalizeStorefrontSort } from "@/modules/catalogue/utils/storefront-sort";
import { getStorefrontMarketState } from "@/shared/storefront/market-context";

interface Props {
  searchParams: Promise<{ q?: string | string[]; sort?: string }>;
}

export const dynamic = "force-dynamic";

export default async function ShopPage({ searchParams }: Props) {
  const [params, marketState] = await Promise.all([
    searchParams,
    getStorefrontMarketState(),
  ]);
  const { listStorefrontCategories, listStorefrontProducts } =
    await import("@/modules/catalogue/services/storefront");
  const categories = await listStorefrontCategories(marketState.selected);
  const searchTerm = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const sort = normalizeStorefrontSort(params.sort);
  const products = await listStorefrontProducts({
    market: marketState.selected,
    searchTerm,
    sort,
  });

  const query = new URLSearchParams();
  if (searchTerm) query.set("q", searchTerm);
  if (sort !== "newest") query.set("sort", sort);
  const returnTo = query.size > 0 ? `/shop?${query.toString()}` : "/shop";

  return (
    <StorefrontListingPage
      title={searchTerm ? "Search results" : "The collection"}
      description={searchTerm
        ? `Pieces matching “${searchTerm}” in the Shopera collection.`
        : "Explore considered pieces across fashion, accessories, shoes and beauty."}
      products={products}
      categories={categories}
      market={marketState.selected}
      searchTerm={searchTerm}
      sort={sort}
      returnTo={returnTo}
    />
  );
}
