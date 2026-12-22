import { registerForPush } from "../notifications";
import { apiClient } from "../api/client";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  fetchProfile,
  requestEmailOtp as apiRequestOtp,
  updateProfile as apiUpdateProfile,
  verifyEmailOtp as apiVerifyOtp,
} from "../api/auth";
import { clearTokens, getAccessToken, saveTokens } from "../api/authStorage";
import { getGuestId, setAuthExpiredListener } from "../api/client";
import { EmailOtpRequestResponse, UserProfile } from "../types";

interface LoginResult {
  user: UserProfile;
  isNewUser: boolean;
  hasGuestCart: boolean;
  guestCartItemCount: number;
  guestId: string | null;
}

interface AuthContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  loading: boolean;
  /** Email-OTP login (identifier = email address). */
  requestOtp: (email: string) => Promise<EmailOtpRequestResponse>;
  verifyOtpAndLogin: (email: string, otp: string) => Promise<LoginResult>;
  updateUserProfile: (
    payload: Partial<Pick<UserProfile, "first_name" | "last_name" | "email">>
  ) => Promise<UserProfile>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const hydrate = useCallback(async () => {
    try {
      const token = await getAccessToken();
      if (!token) {
        setUser(null);
        return;
      }
      const profile = await fetchProfile();
      setUser(profile);
    } catch {
      // If token is invalid/expired and refresh also failed, interceptor already cleared tokens.
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setAuthExpiredListener(() => {
      setUser(null);
    });
    hydrate();
    return () => setAuthExpiredListener(null);
  }, [hydrate]);

  const requestOtp = useCallback(async (email: string) => {
    return apiRequestOtp(email);
  }, []);

  const verifyOtpAndLogin = useCallback(
    async (email: string, otp: string): Promise<LoginResult> => {
      const guestId = await getGuestId();
      const res = await apiVerifyOtp(email, otp, guestId);
      await saveTokens(res.access, res.refresh);
      setUser(res.user);
      return {
        user: res.user,
        isNewUser: res.is_new_user,
        hasGuestCart: res.has_guest_cart,
        guestCartItemCount: res.guest_cart_item_count,
        guestId,
      };
    },
    []
  );

  const updateUserProfile = useCallback(
    async (
      payload: Partial<Pick<UserProfile, "first_name" | "last_name" | "email">>
    ) => {
      const updated = await apiUpdateProfile(payload);
      setUser(updated);
      return updated;
    },
    []
  );

  const refreshProfile = useCallback(async () => {
    const profile = await fetchProfile();
    setUser(profile);
  }, []);

  const logout = useCallback(async () => {
    await clearTokens();
    setUser(null);
  }, []);

  // Push notifications: register this device once the customer is signed in.
  useEffect(() => {
    if (user) void registerForPush(apiClient, "customer");
  }, [user?.id]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: user !== null,
      loading,
      requestOtp,
      verifyOtpAndLogin,
      updateUserProfile,
      refreshProfile,
      logout,
    }),
    [
      user,
      loading,
      requestOtp,
      verifyOtpAndLogin,
      updateUserProfile,
      refreshProfile,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
