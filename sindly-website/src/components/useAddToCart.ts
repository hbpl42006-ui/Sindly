"use client";
import { useCallback } from "react";
import { useCart } from "@/context/CartContext";
import { errMsg } from "@/lib/api";
import { useToast } from "./ui";

/** Adds a variant; if the cart holds another store's items, asks before replacing (same rule as the mobile app). */
export function useAddToCart() {
  const { addItem, replaceStore } = useCart();
  const toast = useToast();
  return useCallback(
    async (variantId: number, qty: number, productName: string) => {
      const r = await addItem(variantId, qty);
      if (r.ok) {
        toast(`${productName} added to cart`);
        return true;
      }
      if (r.conflict) {
        const ok = window.confirm(`Your cart has items from another store. ${r.message}\n\nClear your cart and add this item instead?`);
        if (!ok) return false;
        try {
          await replaceStore(variantId, qty);
          toast(`${productName} added to cart`);
          return true;
        } catch (e) {
          toast(errMsg(e, "Could not switch stores."), "err");
          return false;
        }
      }
      toast(r.message, "err");
      return false;
    },
    [addItem, replaceStore, toast]
  );
}
