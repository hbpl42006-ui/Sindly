"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as api from "@/lib/api";
import { ApiError } from "@/lib/api";
import type { Cart } from "@/lib/types";
import { useAuth } from "./AuthContext";

type AddResult = { ok: true } | { ok: false; conflict: true; message: string } | { ok: false; conflict: false; message: string };
interface CartValue {
  cart: Cart | null;
  loading: boolean;
  count: number;
  refresh: () => Promise<void>;
  addItem: (variantId: number, qty: number) => Promise<AddResult>;
  replaceStore: (variantId: number, qty: number) => Promise<void>;
  updateItem: (itemId: number, qty: number) => Promise<void>;
  removeItem: (itemId: number) => Promise<void>;
  clear: () => Promise<void>;
}
const Ctx = createContext<CartValue | null>(null);
export const useCart = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCart outside CartProvider");
  return v;
};

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setCart(await api.fetchCart());
    } catch {
      setCart(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading) refresh();
  }, [authLoading, user?.id, refresh]);

  const addItem = useCallback(async (variantId: number, qty: number): Promise<AddResult> => {
    try {
      setCart(await api.addCartItem(variantId, qty));
      return { ok: true };
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.code === "CART_STORE_CONFLICT") {
        return { ok: false, conflict: true, message: e.message };
      }
      return { ok: false, conflict: false, message: api.errMsg(e, "Could not add this item.") };
    }
  }, []);

  const value = useMemo<CartValue>(
    () => ({
      cart,
      loading,
      count: cart?.total_quantity ?? 0,
      refresh,
      addItem,
      replaceStore: async (v, q) => setCart(await api.replaceStoreAndAdd(v, q)),
      updateItem: async (id, q) => setCart(await api.updateCartItem(id, q)),
      removeItem: async (id) => setCart(await api.removeCartItem(id)),
      clear: async () => setCart(await api.clearCart()),
    }),
    [cart, loading, refresh, addItem]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
