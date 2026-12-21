import { useFocusEffect } from "@react-navigation/native";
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
import { AccountStackParamList } from "../navigation/types";
import { colors, radius, spacing, typography } from "../theme/colors";
import { CustomerAddress } from "../types";

type Props = NativeStackScreenProps<AccountStackParamList, "AccountHome">;

export function AccountScreen({ navigation }: Props) {
  const { user, isAuthenticated, loading, logout } = useAuth();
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
          <Text style={styles.heroEmoji}>👋</Text>
          <Text style={styles.heroTitle}>Welcome to Sindly</Text>
          <Text style={styles.heroSubtitle}>
            Sign in with your phone number to save delivery addresses, sync your
            cart across sessions, and get ready for faster checkout.
          </Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => navigation.navigate("Login")}
          >
            <Text style={styles.primaryButtonText}>Login with Phone</Text>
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
      </ScrollView>
    );
  }

  const displayName =
    [user.first_name, user.last_name].filter(Boolean).join(" ").trim() ||
    "Sindly Customer";

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.profileCard}>
        <InitialsAvatar name={displayName} size={56} />
        <View style={styles.profileMeta}>
          <Text style={styles.displayName}>{displayName}</Text>
          <Text style={styles.phoneText}>
            {user.phone_number} {user.phone_verified ? "· Verified" : ""}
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
          <Text style={styles.menuIcon}>✏️</Text>
          <View>
            <Text style={styles.menuTitle}>Edit Profile</Text>
            <Text style={styles.menuSubtitle}>Name and email address</Text>
          </View>
        </View>
        <Text style={styles.chevron}>›</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.menuCard}
        onPress={() => navigation.navigate("Orders")}
      >
        <View style={styles.menuLeft}>
          <Text style={styles.menuIcon}>📦</Text>
          <View>
            <Text style={styles.menuTitle}>My Orders</Text>
            <Text style={styles.menuSubtitle}>View order history & status</Text>
          </View>
        </View>
        <Text style={styles.chevron}>›</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.menuCard}
        onPress={() => navigation.navigate("Addresses")}
      >
        <View style={styles.menuLeft}>
          <Text style={styles.menuIcon}>📍</Text>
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
        <Text style={styles.chevron}>›</Text>
      </TouchableOpacity>

      {referral && (
        <View style={styles.menuCard}>
          <View style={styles.menuLeft}>
            <Text style={styles.menuIcon}>🎁</Text>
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
            <Text style={styles.shareText}>Share</Text>
          </TouchableOpacity>
        </View>
      )}

      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Text style={styles.logoutText}>Log out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  shareText: { color: colors.primary, fontWeight: "700", fontSize: 15 },
  container: {
    padding: spacing.lg,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: "center",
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
    borderRadius: radius.md,
    width: "100%",
    alignItems: "center",
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 15,
  },
  infoCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginTop: spacing.md,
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
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
    marginBottom: spacing.md,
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
    color: colors.success,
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
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.sm,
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
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
    backgroundColor: colors.surface,
  },
  logoutText: {
    color: colors.danger,
    fontWeight: "700",
    fontSize: 15,
  },
});
