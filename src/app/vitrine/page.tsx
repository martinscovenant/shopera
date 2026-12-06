import type { Metadata } from "next";
import { StorefrontHeader } from "@/components/storefront-header";
import { StorefrontFooter } from "@/components/storefront-footer";
import { StorefrontVitrineExperience } from "@/components/storefront-vitrine-experience";
import { listStorefrontVitrineProducts } from "@/modules/catalogue/services/storefront";
import { resolveVitrineWall } from "@/modules/vitrine/utils/vitrine-wall";
import { getStorefrontMarketState } from "@/shared/storefront/market-context";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "The Virtual Store",
  description: "Step inside Shopera and explore the collection in an interactive virtual showroom.",
};

export default async function VitrinePage() {
  const marketState = await getStorefrontMarketState();
  const products = await listStorefrontVitrineProducts(marketState.selected, 36);
  const roomProducts = products.map((product) => ({
    ...product,
    wall: resolveVitrineWall(product.categoryName, product.categorySlug),
  }));

  return (
    <>
      <div className="announcement-bar">A new way to discover style <span>—</span> Step inside the Shopera virtual store</div>
      <StorefrontHeader returnTo="/vitrine" />
      <main>
        <StorefrontVitrineExperience
          products={roomProducts}
          market={{
            code: marketState.selected?.code ?? "",
            name: marketState.selected?.name ?? "your market",
          }}
        />
      </main>
      <StorefrontFooter />
    </>
  );
}
