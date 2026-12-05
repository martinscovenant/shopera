import type { ReactNode } from "react";
import { StorefrontPageTransition } from "@/components/storefront-page-transition";

export default function Template({ children }: { children: ReactNode }) {
  return <StorefrontPageTransition>{children}</StorefrontPageTransition>;
}
