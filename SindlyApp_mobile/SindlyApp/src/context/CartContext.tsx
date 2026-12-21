import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  addCartItem,
  CartMergeConflictError,
  CartStoreConflictError,
  clearCart as apiClearCart,
  fetchCart,
  mergeGuestCart,
  removeCartItem,
  replaceStoreAndAdd,
  updateCartItem,
} from "../api/cart";
import { clearGuestIdentity } from "../api/client";
import { Cart, CartMergeAdjustedItem } from "../types";
import { useAuth } from "./AuthContext";

type MergeResult =
  | {
      ok: true;
      merged: boolean;
      adjustedItems: CartMergeAdjustedItem[];
    }
  | {
      ok: false;
      conflict: CartMergeConflictError;
    };

interface CartContextValue {
  cart: Cart | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  addItem: (
    variantId: number,
    quantity: number
  ) => Promise<{ ok: true } | { ok: false; conflict: CartStoreConflictError }>;
  confirmReplaceStore: (variantId: number, quantity: number) => Promise<void>;
  updateItem: (itemId: number, quantity: number) => Promise<void>;
  removeItem: (itemId: number) => Promise<void>;
  clear: () => Promise<void>;
  mergeAfterLogin: (
    guestId: string | null,
    resolution?: "merge" | "keep_user" | "replace_with_guest"
  ) => Promise<MergeResult>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const prevAuthRef = useRef<boolean | null>(null);
  const stateVersionRef = useRef(0);

  const commitCart = useCallback((next: Cart) => {
    stateVersionRef.current += 1;
    setCart(next);
  }, []);

  const refresh = useCallback(async () => {
    const versionAtStart = stateVersionRef.current;
    try {
      setError(null);
      const data = await fetchCart();
      // Ignore stale responses if a newer mutation/merge committed meanwhile.
      if (stateVersionRef.current === versionAtStart) {
        setCart(data);
      }
    } catch {
      if (stateVersionRef.current === versionAtStart) {
        setError("Could not load your cart. Check your connection.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Wait for auth hydration, and re-fetch cart whenever auth state changes
  // (guest <-> logged-in) so badge and CartScreen always match the active owner.
  useEffect(() => {
    if (authLoading) return;
    if (prevAuthRef.current !== isAuthenticated) {
      prevAuthRef.current = isAuthenticated;
      refresh();
    }
  }, [authLoading, isAuthenticated, refresh]);

  const addItem = useCallback(async (variantId: number, quantity: number) => {
    try {
      const data = await addCartItem(variantId, quantity);
      commitCart(data);
      return { ok: true as const };
    } catch (e) {
      if (e instanceof CartStoreConflictError) {
        return { ok: false as const, conflict: e };
      }
      setError("Could not add this item. Please try again.");
      return { ok: false as const, conflict: undefined as any };
    }
  }, [commitCart]);

  const confirmReplaceStore = useCallback(
    async (variantId: number, quantity: number) => {
      const data = await replaceStoreAndAdd(variantId, quantity);
      commitCart(data);
    },
    [commitCart]
  );

  const updateItem = useCallback(async (itemId: number, quantity: number) => {
    const data = await updateCartItem(itemId, quantity);
    commitCart(data);
  }, [commitCart]);

  const removeItem = useCallback(async (itemId: number) => {
    const data = await removeCartItem(itemId);
    commitCart(data);
  }, [commitCart]);

  const clear = useCallback(async () => {
    const data = await apiClearCart();
    commitCart(data);
  }, [commitCart]);

  const mergeAfterLogin = useCallback(
    async (
      guestId: string | null,
      resolution: "merge" | "keep_user" | "replace_with_guest" = "merge"
    ): Promise<MergeResult> => {
      try {
        const res = await mergeGuestCart(guestId, resolution);
        commitCart(res.cart);
        // Guest cart is now merged or explicitly discarded; clear stale guest token.
        await clearGuestIdentity();
        return {
          ok: true,
          merged: res.merged,
          adjustedItems: res.adjusted_items,
        };
      } catch (e) {
        if (e instanceof CartMergeConflictError) {
          return { ok: false, conflict: e };
        }
        throw e;
      }
    },
    [commitCart]
  );

  const value = useMemo(
    () => ({
      cart,
      loading,
      error,
      refresh,
      addItem,
      confirmReplaceStore,
      updateItem,
      removeItem,
      clear,
      mergeAfterLogin,
    }),
    [
      cart,
      loading,
      error,
      refresh,
      addItem,
      confirmReplaceStore,
      updateItem,
      removeItem,
      clear,
      mergeAfterLogin,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within a CartProvider");
  return ctx;
}
