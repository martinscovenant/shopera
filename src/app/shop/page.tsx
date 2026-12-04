import { StorefrontListingPage } from "@/components/storefront-listing-page";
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
  const products = await listStorefrontProducts({
    market: marketState.selected,
    searchTerm,
  });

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
      returnTo={searchTerm ? `/shop?q=${encodeURIComponent(searchTerm)}` : "/shop"}
    />
  );
}
