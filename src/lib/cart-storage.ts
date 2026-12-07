const CART_STORAGE_KEY = 'kedai_seduh_cart_v1';
const CART_EVENT = 'kedai-seduh-cart-update';

let cachedRaw: string | null = null;
let cachedParsed: Record<string, number> = {};
const EMPTY_CART: Record<string, number> = {};

function parseCart(raw: string | null): Record<string, number> {
  if (!raw) return EMPTY_CART;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return EMPTY_CART;
    }
    const clean: Record<string, number> = {};
    for (const [id, qty] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof qty === 'number' && Number.isInteger(qty) && qty >= 1 && qty <= 99) {
        clean[id] = qty;
      }
    }
    return clean;
  } catch {
    return EMPTY_CART;
  }
}

export function subscribeCart(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => listener();
  window.addEventListener(CART_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(CART_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export function getCartSnapshot(): Record<string, number> {
  if (typeof window === 'undefined') return EMPTY_CART;
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    cachedParsed = parseCart(raw);
    return cachedParsed;
  } catch {
    return EMPTY_CART;
  }
}

export function getServerCartSnapshot(): Record<string, number> {
  return EMPTY_CART;
}

export function saveCartQuantities(quantities: Record<string, number>): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(quantities);
    cachedRaw = serialized;
    cachedParsed = quantities;
    window.localStorage.setItem(CART_STORAGE_KEY, serialized);
    window.dispatchEvent(new Event(CART_EVENT));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}
