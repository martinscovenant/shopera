"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  addStorefrontCartItem,
  getStorefrontCartServerSnapshot,
  getStorefrontCartSnapshot,
  hydrateStorefrontCartFromStorage,
  removeStorefrontCartItem,
  subscribeToStorefrontCart,
  syncStorefrontCartFromStorage,
  updateStorefrontCartQuantity,
  type NewStorefrontCartItem,
} from "./storefront-cart-store";

interface StorefrontCartContextValue {
  items: ReturnType<typeof getStorefrontCartSnapshot>;
  totalQuantity: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: NewStorefrontCartItem, quantity?: number) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
}

const StorefrontCartContext = createContext<StorefrontCartContextValue | null>(null);

export function StorefrontCartProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(
    subscribeToStorefrontCart,
    getStorefrontCartSnapshot,
    getStorefrontCartServerSnapshot,
  );
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    hydrateStorefrontCartFromStorage();
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === "shopera.guest-cart.v1") {
        syncStorefrontCartFromStorage();
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);
  const addItem = useCallback((item: NewStorefrontCartItem, quantity = 1) => {
    addStorefrontCartItem(item, quantity);
    setIsOpen(true);
  }, []);
  const updateQuantity = useCallback((key: string, quantity: number) => {
    updateStorefrontCartQuantity(key, quantity);
  }, []);
  const removeItem = useCallback((key: string) => removeStorefrontCartItem(key), []);

  const totalQuantity = useMemo(
    () => items.reduce((total, item) => total + item.quantity, 0),
    [items],
  );
  const value = useMemo(() => ({
    items,
    totalQuantity,
    isOpen,
    openCart,
    closeCart,
    addItem,
    updateQuantity,
    removeItem,
  }), [items, totalQuantity, isOpen, openCart, closeCart, addItem, updateQuantity, removeItem]);

  return (
    <StorefrontCartContext.Provider value={value}>
      {children}
    </StorefrontCartContext.Provider>
  );
}

export function useStorefrontCart() {
  const context = useContext(StorefrontCartContext);
  if (!context) {
    throw new Error("useStorefrontCart must be used within StorefrontCartProvider");
  }
  return context;
}
