"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AUTH_EXPIRED_EVENT, fetchProfile, guest, mergeGuestCart, tokens, ApiError } from "@/lib/api";
import type { OtpVerifyResponse, UserProfile } from "@/lib/types";

interface AuthValue {
  user: UserProfile | null;
  loading: boolean;
  /** Persist tokens from a verified OTP response and merge any guest cart. */
  completeLogin: (res: OtpVerifyResponse) => Promise<void>;
  setUser: (u: UserProfile) => void;
  logout: () => void;
}
const Ctx = createContext<AuthValue | null>(null);
export const useAuth = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth outside AuthProvider");
  return v;
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!tokens.access()) {
      setLoading(false);
      return;
    }
    fetchProfile()
      .then(setUser)
      .catch(() => tokens.clear())
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, []);

  const completeLogin = useCallback(async (res: OtpVerifyResponse) => {
    const guestId = guest.id();
    tokens.save(res.access, res.refresh);
    setUser(res.user);
    if (res.has_guest_cart && guestId) {
      try {
        await mergeGuestCart(guestId, "merge");
      } catch (e) {
        if (e instanceof ApiError && e.code === "CART_MERGE_CONFLICT") {
          const d = e.data as { user_cart: { merchant_name: string }; guest_cart: { merchant_name: string } };
          const keepGuest = window.confirm(
            `You have items from ${d.guest_cart.merchant_name} in this browser and ${d.user_cart.merchant_name} in your saved cart.\n\nOK = use the items from this browser\nCancel = keep your saved cart`
          );
          await mergeGuestCart(guestId, keepGuest ? "replace_with_guest" : "keep_user").catch(() => {});
        }
      }
    }
    guest.clear();
  }, []);

  const logout = useCallback(() => {
    tokens.clear();
    guest.clear();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, completeLogin, setUser, logout }), [user, loading, completeLogin, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
