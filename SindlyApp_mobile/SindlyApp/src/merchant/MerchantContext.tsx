import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  clearMerchantSession,
  loadMerchantSession,
  merchantLogin,
  setMerchantExpiredListener,
} from "./api";
import { registerForPush } from "../notifications";
import { merchantClient } from "./api";
import { MerchantStaff } from "./types";

interface MerchantCtx {
  staff: MerchantStaff | null;
  ready: boolean;
  /** True while the "Merchant login" screen is open (customer app stays the default). */
  loginOpen: boolean;
  openLogin: () => void;
  closeLogin: () => void;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<MerchantCtx | null>(null);

export function MerchantProvider({ children }: { children: React.ReactNode }) {
  const [staff, setStaff] = useState<MerchantStaff | null>(null);
  const [ready, setReady] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);

  useEffect(() => {
    loadMerchantSession()
      .then(setStaff)
      .finally(() => setReady(true));
    setMerchantExpiredListener(() => setStaff(null));
    return () => setMerchantExpiredListener(null);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const s = await merchantLogin(email, password);
    setStaff(s);
    setLoginOpen(false);
  }, []);

  const logout = useCallback(async () => {
    await clearMerchantSession();
    setStaff(null);
  }, []);

  useEffect(() => {
    if (staff) void registerForPush(merchantClient, "merchant");
  }, [staff?.id]);

  const value = useMemo(
    () => ({
      staff,
      ready,
      loginOpen,
      openLogin: () => setLoginOpen(true),
      closeLogin: () => setLoginOpen(false),
      login,
      logout,
    }),
    [staff, ready, loginOpen, login, logout]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMerchant() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useMerchant must be used inside MerchantProvider");
  return c;
}
