import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useCallback, useState } from "react";
import {
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { fetchAddresses } from "../api/addresses";
import { fetchMyReferral, ReferralInfo } from "../api/growth";
import { InitialsAvatar } from "../components/InitialsAvatar";
import { LoadingView } from "../components/StateView";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { PillHeader, SindlyDot } from "../components/info";
import { URLS } from "../content/business";
import { useMerchant } from "../merchant/MerchantContext";
import { AccountStackParamList } from "../navigation/types";
import { colors, radius, shadow, spacing, typography } from "../theme/colors";
import { CustomerAddress } from "../types";

type Props = NativeStackScreenProps<AccountStackParamList, "AccountHome">;

const SUPPORT_LINKS: { label: string; screen?: "Help" | "About"; url?: string }[] = [
  { label: "Help & Support", screen: "Help" },
  { label: "About Us", screen: "About" },
  { label: "Privacy Policy", url: URLS.privacy },
  { label: "Terms & Conditions", url: URLS.terms },
  { label: "Shipping & Delivery Policy", url: URLS.shipping },
  { label: "Cancellation & Refund Policy", url: URLS.refund },
];

export function AccountScreen({ navigation }: Props) {
  const { user, isAuthenticated, loading, logout } = useAuth();
  const { openLogin: openMerchantLogin } = useMerchant();
  const { cart } = useCart();
  const [defaultAddress, setDefaultAddress] = useState<CustomerAddress | null>(null);
  const [addressCount, setAddressCount] = useState(0);
  const [referral, setReferral] = useState<ReferralInfo | null>(null);

  const handleShareReferral = async () => {
    if (!referral) return;
    try {
      await Share.share({ message: referral.share_message });
    } catch {
      Alert.alert("Could not open share sheet");
    }
  };

  const loadAddressSummary = useCallback(async () => {
    if (!isAuthenticated) {
      setDefaultAddress(null);
      setAddressCount(0);
      setReferral(null);
      return;
    }
    try {
      const list = await fetchAddresses();
      setAddressCount(list.length);
      setDefaultAddress(list.find((a) => a.is_default) ?? list[0] ?? null);
    } catch {
      // Keep UI clean; full address list screen handles errors explicitly.
    }
    try {
      setReferral(await fetchMyReferral());
    } catch {
      setReferral(null);
    }
  }, [isAuthenticated]);

  useFocusEffect(
    useCallback(() => {
      loadAddressSummary();
    }, [loadAddressSummary])
  );

  const handleLogout = () => {
    Alert.alert(
      "Log out?",
      "You'll switch back to guest mode. Your saved cart and addresses stay safe on your account.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log out",
          style: "destructive",
          onPress: () => logout(),
        },
      ]
    );
  };

  if (loading) return <LoadingView label="Checking account..." />;

  if (!isAuthenticated || !user) {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.heroCard}>
          <View style={styles.heroIcon}><Ionicons name="person" size={32} color={colors.primary} /></View>
          <Text style={styles.heroTitle}>Welcome to Sindly</Text>
          <Text style={styles.heroSubtitle}>
            Sign in with your email to save delivery addresses, sync your
            cart across sessions, and get ready for faster checkout.
          </Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => navigation.navigate("Login")}
          >
            <Text style={styles.primaryButtonText}>Login with Email</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoLabel}>Current session</Text>
          <Text style={styles.infoValue}>Browsing as Guest</Text>
          <Text style={styles.infoHint}>
            {cart && cart.total_quantity > 0
              ? `You have ${cart.total_quantity} item(s) in your guest cart. They'll merge when you log in.`
              : "Items you add to your cart will be kept when you log in."}
          </Text>
        </View>

      <PillHeader label="Support" style={{ marginTop: spacing.md }} />
      <View style={styles.supportCard}>
        {SUPPORT_LINKS.map((l, i) => (
          <TouchableOpacity
            key={l.label}
            style={[styles.supportRow, i > 0 && styles.supportRowBorder]}
            onPress={() => (l.screen ? navigation.navigate(l.screen) : navigation.navigate("WebPage", { title: l.label, url: l.url! }))}
          >
            <SindlyDot />
            <Text style={styles.supportText}>{l.label}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        style={{ alignItems: "center", paddingVertical: spacing.lg }}
        onPress={openMerchantLogin}
      >
        <Text style={{ color: colors.primary, fontWeight: "700" }}>Store owner? Merchant login →</Text>
      </TouchableOpacity>
      </ScrollView>
    );
  }

  const displayName =
    [user.first_name, user.last_name].filter(Boolean).join(" ").trim() ||
    "Sindly Customer";

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.profileCard}>
        <InitialsAvatar name={displayName} size={64} round />
        <View style={styles.profileMeta}>
          <Text style={styles.displayName}>{displayName}</Text>
          <Text style={styles.phoneText}>
            {user.phone_number || user.email}{user.phone_verified || user.email_verified ? "  ·  Verified" : ""}
          </Text>
          {user.email ? (
            <Text style={styles.emailText}>{user.email}</Text>
          ) : (
            <Text style={styles.emailPlaceholder}>Add your email in profile</Text>
          )}
        </View>
      </View>

      <TouchableOpacity
        style={styles.menuCard}
        onPress={() => navigation.navigate("EditProfile")}
      >
        <View style={styles.menuLeft}>
          <View style={[styles.menuIconWrap, { backgroundColor: "#EAF1FF" }]}><Ionicons name="create-outline" size={20} color="#4C6EF5" /></View>
          <View>
            <Text style={styles.menuTitle}>Edit Profile</Text>
            <Text style={styles.menuSubtitle}>Name and email address</Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.muted} />
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.menuCard}
        onPress={() => navigation.navigate("Orders")}
      >
        <View style={styles.menuLeft}>
          <View style={[styles.menuIconWrap, { backgroundColor: "#FFF0E6" }]}><Ionicons name="receipt-outline" size={20} color="#E85A00" /></View>
          <View>
            <Text style={styles.menuTitle}>My Orders</Text>
            <Text style={styles.menuSubtitle}>View order history & status</Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.muted} />
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.menuCard}
        onPress={() => navigation.navigate("Addresses")}
      >
        <View style={styles.menuLeft}>
          <View style={[styles.menuIconWrap, { backgroundColor: "#E6F6EF" }]}><Ionicons name="location-outline" size={20} color="#1BA672" /></View>
          <View style={styles.menuTextWrap}>
            <Text style={styles.menuTitle}>
              Saved Addresses{addressCount > 0 ? ` (${addressCount})` : ""}
            </Text>
            <Text style={styles.menuSubtitle} numberOfLines={2}>
              {defaultAddress
                ? `${defaultAddress.label.toUpperCase()}: ${defaultAddress.address_line}, ${defaultAddress.pincode}`
                : "Add a delivery address"}
            </Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.muted} />
      </TouchableOpacity>

      {referral && (
        <View style={styles.menuCard}>
          <View style={styles.menuLeft}>
            <View style={[styles.menuIconWrap, { backgroundColor: "#FCEBF3" }]}><Ionicons name="gift-outline" size={20} color="#D6336C" /></View>
            <View style={styles.menuTextWrap}>
              <Text style={styles.menuTitle}>Refer & Earn</Text>
              <Text style={styles.menuSubtitle}>
                Your code: {referral.code} · {referral.completed_referrals} friend(s) joined
              </Text>
              <Text style={styles.menuSubtitle}>
                You both get ₹50 off after their first delivered order.
              </Text>
            </View>
          </View>
          <TouchableOpacity onPress={handleShareReferral}>
            <View style={styles.sharePill}><Text style={styles.shareText}>Share</Text></View>
          </TouchableOpacity>
        </View>
      )}

      <PillHeader label="Support" style={{ marginTop: spacing.md }} />
      <View style={styles.supportCard}>
        {SUPPORT_LINKS.map((l, i) => (
          <TouchableOpacity
            key={l.label}
            style={[styles.supportRow, i > 0 && styles.supportRowBorder]}
            onPress={() => (l.screen ? navigation.navigate(l.screen) : navigation.navigate("WebPage", { title: l.label, url: l.url! }))}
          >
            <SindlyDot />
            <Text style={styles.supportText}>{l.label}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={20} color={colors.danger} />
        <Text style={styles.logoutText}>Log out</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={{ alignItems: "center", paddingVertical: spacing.lg }}
        onPress={openMerchantLogin}
      >
        <Text style={{ color: colors.primary, fontWeight: "700" }}>Store owner? Merchant login →</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  supportCard: { backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.lg, overflow: "hidden" },
  supportRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: spacing.lg, paddingVertical: 15 },
  supportRowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  supportText: { flex: 1, ...typography.bodyMedium, color: colors.ink },
  shareText: { color: colors.primary, fontWeight: "700", fontSize: 13 },
  sharePill: { backgroundColor: colors.primarySoft, paddingHorizontal: spacing.md, minHeight: 36, justifyContent: "center", borderRadius: radius.pill },
  menuIconWrap: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  heroIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center", marginBottom: spacing.md },
  container: {
    padding: spacing.lg,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.xl,
    alignItems: "center",
    ...shadow.card,
  },
  heroEmoji: {
    fontSize: 40,
    marginBottom: spacing.sm,
  },
  heroTitle: {
    ...typography.h2,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  heroSubtitle: {
    ...typography.body,
    color: colors.inkSoft,
    textAlign: "center",
    marginBottom: spacing.lg,
    lineHeight: 20,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.button,
    minHeight: 50,
    justifyContent: "center",
    width: "100%",
    alignItems: "center",
  },
  primaryButtonText: {
    color: colors.white,
    fontWeight: "700",
    fontSize: 15,
  },
  infoCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.lg,
    marginTop: spacing.md,
    ...shadow.card,
  },
  infoLabel: {
    ...typography.caption,
    color: colors.muted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  infoValue: {
    ...typography.h3,
    color: colors.ink,
    marginTop: 2,
  },
  infoHint: {
    ...typography.caption,
    color: colors.inkSoft,
    marginTop: spacing.xs,
    lineHeight: 18,
  },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.lg,
    gap: spacing.md,
    marginBottom: spacing.lg,
    ...shadow.card,
  },
  profileMeta: {
    flex: 1,
  },
  displayName: {
    ...typography.h2,
    color: colors.ink,
  },
  phoneText: {
    ...typography.body,
    color: colors.inkSoft,
    marginTop: 2,
  },
  emailText: {
    ...typography.caption,
    color: colors.inkSoft,
    marginTop: 2,
  },
  emailPlaceholder: {
    ...typography.caption,
    color: colors.muted,
    marginTop: 2,
  },
  menuCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.lg,
    marginBottom: spacing.sm,
    minHeight: 64,
    ...shadow.card,
  },
  menuLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    flex: 1,
  },
  menuTextWrap: {
    flex: 1,
  },
  menuIcon: {
    fontSize: 22,
  },
  menuTitle: {
    ...typography.bodyBold,
    color: colors.ink,
  },
  menuSubtitle: {
    ...typography.caption,
    color: colors.inkSoft,
    marginTop: 2,
  },
  chevron: {
    fontSize: 24,
    color: colors.muted,
    marginLeft: spacing.sm,
  },
  logoutButton: {
    marginTop: spacing.lg,
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 52,
    borderRadius: radius.card,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.dangerSoft,
  },
  logoutText: {
    color: colors.danger,
    fontWeight: "700",
    fontSize: 15,
  },
});
