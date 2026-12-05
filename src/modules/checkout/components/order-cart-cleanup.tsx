"use client";

import { useEffect } from "react";
import { clearStorefrontCart } from "@/modules/cart/storefront-cart-store";

export function OrderCartCleanup({ paid }: { paid: boolean }) {
  useEffect(() => {
    if (paid) clearStorefrontCart();
  }, [paid]);
  return null;
}
