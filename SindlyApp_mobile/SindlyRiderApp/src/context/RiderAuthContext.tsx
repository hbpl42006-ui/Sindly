import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  clearRiderTokens,
  getRiderAccessToken,
  saveRiderTokens,
} from "../api/client";
import {
  fetchRiderProfile,
  setRiderDutyStatus,
  verifyRiderLogin,
} from "../api/rider";
import { riderApi } from "../api/client";
import { registerForPush } from "../notifications";
import { RiderProfile } from "../types";

interface RiderAuthContextValue {
  rider: RiderProfile | null;
  loading: boolean;
  loginWithOtp: (email: string, otp: string) => Promise<void>;
  toggleDuty: (isOnline: boolean) => Promise<void>;
  logout: () => Promise<void>;
}

const RiderAuthContext = createContext<RiderAuthContextValue | undefined>(undefined);

export function RiderAuthProvider({ children }: { children: React.ReactNode }) {
  const [rider, setRider] = useState<RiderProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await getRiderAccessToken();
        if (token) {
          const profile = await fetchRiderProfile();
          setRider(profile);
        }
      } catch {
        await clearRiderTokens();
        setRider(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (rider) void registerForPush(riderApi, "rider");
  }, [rider?.id]);

  const loginWithOtp = useCallback(async (email: string, otp: string) => {
    const res = await verifyRiderLogin(email, otp);
    await saveRiderTokens(res.access, res.refresh);
    setRider(res.rider);
  }, []);

  const toggleDuty = useCallback(async (isOnline: boolean) => {
    const updated = await setRiderDutyStatus(isOnline);
    setRider(updated);
  }, []);

  const logout = useCallback(async () => {
    await clearRiderTokens();
    setRider(null);
  }, []);

  return (
    <RiderAuthContext.Provider
      value={{ rider, loading, loginWithOtp, toggleDuty, logout }}
    >
      {children}
    </RiderAuthContext.Provider>
  );
}

export function useRiderAuth() {
  const ctx = useContext(RiderAuthContext);
  if (!ctx) throw new Error("useRiderAuth must be used inside RiderAuthProvider");
  return ctx;
}
