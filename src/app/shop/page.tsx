import { StorefrontListingPage } from "@/components/storefront-listing-page";
import {
  listStorefrontCategories,
  listStorefrontProducts,
} from "@/modules/catalogue/services/storefront";
import { getStorefrontMarketState } from "@/shared/storefront/market-context";

interface Props {
  searchParams: Promise<{ q?: string | string[]; sort?: string }>;
}

export const dynamic = "force-dynamic";

export default async function ShopPage({ searchParams }: Props) {
  const [params, categories, marketState] = await Promise.all([
    searchParams,
    listStorefrontCategories(),
    getStorefrontMarketState(),
  ]);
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
