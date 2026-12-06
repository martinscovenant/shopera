export interface StorefrontCartItem {
  key: string;
  productId: string;
  productSlug: string;
  productName: string;
  imageUrl: string;
  imageAlt: string;
  variantId: string;
  optionLabel: string;
  sku: string | null;
  marketCode: string;
  marketName: string;
  currencyCode: string;
  minorUnit: number;
  amountMinor: number;
  quantity: number;
}

export type NewStorefrontCartItem = Omit<StorefrontCartItem, "key" | "quantity">;

const STORAGE_KEY = "shopera.guest-cart.v1";
const EMPTY_CART: StorefrontCartItem[] = [];
let cartItems: StorefrontCartItem[] = EMPTY_CART;
let hydrated = false;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cartItems));
  } catch {
    // Keep the in-memory cart usable when browser storage is unavailable.
  }
}

function isCartItem(value: unknown): value is StorefrontCartItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.key === "string"
    && typeof item.productId === "string"
    && typeof item.productSlug === "string"
    && typeof item.productName === "string"
    && typeof item.imageUrl === "string"
    && typeof item.imageAlt === "string"
    && typeof item.variantId === "string"
    && typeof item.optionLabel === "string"
    && (typeof item.sku === "string" || item.sku === null)
    && typeof item.marketCode === "string"
    && typeof item.marketName === "string"
    && typeof item.currencyCode === "string"
    && /^[A-Z]{3}$/.test(item.currencyCode)
    && Number.isInteger(item.minorUnit)
    && Number(item.minorUnit) >= 0
    && Number(item.minorUnit) <= 4
    && Number.isSafeInteger(item.amountMinor)
    && Number(item.amountMinor) >= 0
    && Number.isInteger(item.quantity)
    && Number(item.quantity) >= 1
    && Number(item.quantity) <= 99;
}

function readStoredCart(): StorefrontCartItem[] {
  if (typeof window === "undefined") return EMPTY_CART;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_CART;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY_CART;
    return parsed.filter(isCartItem).slice(0, 50);
  } catch {
    return EMPTY_CART;
  }
}

export function subscribeToStorefrontCart(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getStorefrontCartSnapshot() {
  return cartItems;
}

export function getStorefrontCartServerSnapshot() {
  return EMPTY_CART;
}

export function hydrateStorefrontCartFromStorage() {
  if (typeof window === "undefined" || hydrated) return;
  hydrated = true;
  cartItems = readStoredCart();
  notify();
}

export function syncStorefrontCartFromStorage() {
  if (typeof window === "undefined") return;
  cartItems = readStoredCart();
  notify();
}

export function addStorefrontCartItem(input: NewStorefrontCartItem, quantity = 1) {
  if (!Number.isInteger(quantity) || quantity < 1) return;
  const addition = Math.min(99, quantity);
  const key = `${input.variantId}:${input.marketCode}:${input.currencyCode}`;
  const existing = cartItems.find((item) => item.key === key);
  if (existing) {
    cartItems = cartItems.map((item) => item.key === key
      ? { ...item, quantity: Math.min(99, item.quantity + addition) }
      : item);
  } else {
    cartItems = [...cartItems, { ...input, key, quantity: addition }].slice(0, 50);
  }
  persist();
  notify();
}

export function updateStorefrontCartQuantity(key: string, quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 1) return;
  cartItems = cartItems.map((item) => item.key === key
    ? { ...item, quantity: Math.min(99, quantity) }
    : item);
  persist();
  notify();
}

export function removeStorefrontCartItem(key: string) {
  cartItems = cartItems.filter((item) => item.key !== key);
  persist();
  notify();
}

export function clearStorefrontCart() {
  cartItems = EMPTY_CART;
  persist();
  notify();
}
