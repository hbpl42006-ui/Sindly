import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { fetchAddresses } from "../api/addresses";
import { extractApiError } from "../api/errors";
import { CouponValidation, validateCoupon } from "../api/growth";
import { placeOrder } from "../api/orders";
import { EmptyView, LoadingView } from "../components/StateView";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { CartStackParamList } from "../navigation/types";
import { colors, radius, shadow, spacing, typography } from "../theme/colors";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CustomerAddress, OrderDetail, PaymentMethod } from "../types";

type Props = NativeStackScreenProps<CartStackParamList, "Checkout">;

function addressIcon(label: string): string {
  if (label === "work") return "🏢";
  if (label === "home") return "🏠";
  return "📍";
}

export function CheckoutScreen({ navigation }: Props) {
  const { isAuthenticated } = useAuth();
  const { cart, refresh: refreshCart } = useCart();

  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [addressDropdownOpen, setAddressDropdownOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const insets = useSafeAreaInsets();
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [notes, setNotes] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<CouponValidation | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAddresses = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    try {
      const list = await fetchAddresses();
      setAddresses(list);
      setSelectedAddressId((prev) => {
        if (prev && list.some((a) => a.id === prev)) return prev;
        const def = list.find((a) => a.is_default) ?? list[0];
        return def ? def.id : null;
      });
    } catch (e) {
      setError(extractApiError(e, "Could not load saved addresses."));
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useFocusEffect(
    useCallback(() => {
      loadAddresses();
    }, [loadAddresses])
  );

  const goToAccountTab = (screen: "Login" | "Addresses") => {
    const parent = navigation.getParent();
    parent?.navigate("AccountTab", { screen });
  };

  const handleApplyCoupon = async () => {
    const code = couponInput.trim();
    if (!code || !cart) return;
    setApplyingCoupon(true);
    setCouponError(null);
    try {
      setCoupon(await validateCoupon(code, cart.subtotal, cart.merchant_id));
    } catch (e) {
      setCoupon(null);
      setCouponError(extractApiError(e, "Could not apply coupon."));
    } finally {
      setApplyingCoupon(false);
    }
  };

  const removeCoupon = () => {
    setCoupon(null);
    setCouponError(null);
    setCouponInput("");
  };

  const handlePlaceOrder = async () => {
    setError(null);
    if (!isAuthenticated) {
      Alert.alert("Login required", "Please login to place your order.", [
        { text: "Cancel", style: "cancel" },
        { text: "Login", onPress: () => goToAccountTab("Login") },
      ]);
      return;
    }
    if (!selectedAddressId) {
      setError("Please select or add a delivery address.");
      return;
    }
    setSubmitting(true);
    try {
      const order = await placeOrder({
        address_id: selectedAddressId,
        payment_method: paymentMethod === "online" ? "cashfree" : paymentMethod,
        notes: notes.trim(),
        coupon_code: coupon ? coupon.code : undefined,
      });
      await refreshCart();
      if (order.online_payment) {
        const { online_payment: session, ...rest } = order;
        navigation.replace("OnlinePayment", { order: rest as OrderDetail, session });
        return;
      }
      navigation.replace("OrderConfirmation", { order });
    } catch (e) {
      const msg = extractApiError(e, "Could not place order. Please try again.");
      setError(msg);
      Alert.alert("Checkout failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingView label="Preparing checkout..." />;
  if (!cart || cart.items.length === 0) {
    return <EmptyView message="Your cart is empty." />;
  }

  if (!isAuthenticated) {
    return (
      <View style={styles.centered}>
        <Text style={styles.title}>Login to Checkout</Text>
        <Text style={styles.subtitle}>
          Sign in with your phone number to select a delivery address and place
          your order.
        </Text>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => goToAccountTab("Login")}
        >
          <Text style={styles.primaryButtonText}>Go to Login</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const discount = coupon ? Number(coupon.discount_amount) : 0;
  const payable = (Number(cart.subtotal) - discount).toFixed(2);

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) ?? null;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Address Section */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.sectionTitle}>Delivery Address</Text>
            <TouchableOpacity onPress={() => goToAccountTab("Addresses")}>
              <Text style={styles.linkText}>Change</Text>
            </TouchableOpacity>
          </View>

          {addresses.length === 0 ? (
            <TouchableOpacity
              style={styles.addAddressPrompt}
              onPress={() => goToAccountTab("Addresses")}
            >
              <Text style={styles.addAddressPromptText}>
                + Add a delivery address to continue
              </Text>
            </TouchableOpacity>
          ) : (
            <>
              <TouchableOpacity
                style={styles.selectedBox}
                onPress={() => setAddressDropdownOpen((o) => !o)}
              >
                <View style={styles.iconBadge}>
                  <Ionicons
                    name={selectedAddress?.label === "work" ? "business" : selectedAddress?.label === "home" ? "home" : "location"}
                    size={20}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.addressLabel}>
                    {selectedAddress
                      ? `${selectedAddress.label.toUpperCase()}${
                          selectedAddress.is_default ? " · Default" : ""
                        }`
                      : "Select an address"}
                  </Text>
                  {selectedAddress && (
                    <Text style={styles.addressText}>
                      {selectedAddress.address_line}, {selectedAddress.city} -{" "}
                      {selectedAddress.pincode}
                    </Text>
                  )}
                </View>
                <Ionicons name={addressDropdownOpen ? "chevron-up" : "chevron-down"} size={18} color={colors.muted} />
              </TouchableOpacity>

              {addressDropdownOpen && (
                <View style={styles.dropdownList}>
                  {addresses.map((addr) => {
                    const active = addr.id === selectedAddressId;
                    return (
                      <TouchableOpacity
                        key={addr.id}
                        style={[
                          styles.dropdownItem,
                          active && styles.dropdownItemActive,
                        ]}
                        onPress={() => {
                          setSelectedAddressId(addr.id);
                          setAddressDropdownOpen(false);
                        }}
                      >
                        <Text style={styles.addressLabel}>
                          {addr.label.toUpperCase()}
                          {addr.is_default ? " · Default" : ""}
                        </Text>
                        <Text style={styles.addressText}>
                          {addr.address_line}, {addr.city} - {addr.pincode}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </>
          )}
        </View>

        {/* Payment Method Section */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Payment Method</Text>

          <TouchableOpacity
            style={[
              styles.paymentOption,
              paymentMethod === "cod" && styles.paymentOptionActive,
            ]}
            onPress={() => setPaymentMethod("cod")}
          >
            <View style={styles.iconBadge}>
              <Ionicons name="cash-outline" size={22} color={colors.success} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.paymentTitle}>Cash on Delivery</Text>
              <Text style={styles.paymentSub}>Pay when your order arrives</Text>
            </View>
            <View
              style={[
                styles.radio,
                paymentMethod === "cod" && styles.radioActive,
              ]}
            >
              {paymentMethod === "cod" && <View style={styles.radioInner} />}
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.paymentOption,
              paymentMethod === "online" && styles.paymentOptionActive,
            ]}
            onPress={() => setPaymentMethod("online")}
          >
            <View style={styles.iconBadge}>
              <Ionicons name="card-outline" size={22} color={colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.paymentTitle}>Pay Online</Text>
              <Text style={styles.paymentSub}>UPI, cards, netbanking, wallets</Text>
            </View>
            <View
              style={[
                styles.radio,
                paymentMethod === "online" && styles.radioActive,
              ]}
            >
              {paymentMethod === "online" && <View style={styles.radioInner} />}
            </View>
          </TouchableOpacity>
        </View>

        {/* Coupon Section */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Have a coupon?</Text>
          {coupon ? (
            <View style={styles.couponRow}>
              <View style={styles.couponApplied}>
                <Ionicons name="pricetag" size={16} color={colors.success} />
                <Text style={styles.freeText}>
                  {coupon.code} applied — you save ₹{coupon.discount_amount}
                </Text>
              </View>
              <TouchableOpacity onPress={removeCoupon}>
                <Text style={styles.linkText}>Remove</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.couponBox}>
              <Ionicons name="pricetag-outline" size={18} color={colors.muted} />
              <TextInput
                style={styles.couponInput}
                placeholder="Enter coupon code"
                placeholderTextColor={colors.muted}
                autoCapitalize="characters"
                autoCorrect={false}
                value={couponInput}
                onChangeText={(t) => setCouponInput(t.toUpperCase())}
              />
              <TouchableOpacity
                style={[styles.applyButton, (!couponInput.trim() || applyingCoupon) && styles.buttonDisabled]}
                disabled={!couponInput.trim() || applyingCoupon}
                onPress={handleApplyCoupon}
              >
                {applyingCoupon ? (
                  <ActivityIndicator color={colors.surface} />
                ) : (
                  <Text style={styles.primaryButtonText}>Apply</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
          {couponError && <Text style={styles.errorText}>{couponError}</Text>}
        </View>

        {/* Order Summary Section */}
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.cardHeader}
            activeOpacity={0.7}
            onPress={() => setSummaryOpen((o) => !o)}
          >
            <Text style={styles.sectionTitle}>Order summary</Text>
            <Ionicons name={summaryOpen ? "chevron-up" : "chevron-down"} size={20} color={colors.muted} />
          </TouchableOpacity>
          <Text style={styles.merchantName}>{cart.merchant_name}</Text>
          {summaryOpen && cart.items.map((item) => (
            <View key={item.id} style={styles.itemRow}>
              <Text style={styles.itemName} numberOfLines={1}>
                {item.quantity} × {item.product_name} ({item.variant_name})
              </Text>
              <Text style={styles.itemPrice}>₹{item.line_total}</Text>
            </View>
          ))}
          <View style={styles.divider} />
          <View style={styles.itemRow}>
            <Text style={styles.addressText}>Delivery Fee</Text>
            <Text style={styles.freeText}>FREE</Text>
          </View>
          {coupon && (
            <View style={styles.itemRow}>
              <Text style={styles.freeText}>Coupon ({coupon.code})</Text>
              <Text style={styles.freeText}>-₹{coupon.discount_amount}</Text>
            </View>
          )}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>₹{payable}</Text>
          </View>
        </View>

        {/* Delivery Notes */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Delivery notes (optional)</Text>
          <TextInput
            style={styles.notesInput}
            placeholder="e.g. Ring the bell twice"
            placeholderTextColor={colors.muted}
            value={notes}
            onChangeText={setNotes}
            multiline
          />
        </View>

        {error && <Text style={styles.errorText}>{error}</Text>}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        <TouchableOpacity
          style={[
            styles.primaryButton,
            (submitting || !selectedAddressId) && styles.buttonDisabled,
          ]}
          onPress={handlePlaceOrder}
          disabled={submitting || !selectedAddressId}
        >
          {submitting ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <>
              <Text style={styles.primaryButtonText}>
                {paymentMethod === "online" ? "Pay & place order" : "Place order"}
              </Text>
              <Text style={styles.primaryButtonText}>₹{payable}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xxl },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  title: { ...typography.h2, color: colors.ink, marginBottom: spacing.xs },
  subtitle: {
    ...typography.body,
    color: colors.inkSoft,
    textAlign: "center",
    marginBottom: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.card,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  linkText: { ...typography.bodyBold, color: colors.primary },
  addAddressPrompt: {
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderStyle: "dashed",
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
    backgroundColor: colors.primarySoft,
  },
  addAddressPromptText: { ...typography.bodyBold, color: colors.primary },
  selectedBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderRadius: radius.button,
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  iconEmoji: { fontSize: 18 },
  addressLabel: { ...typography.bodyBold, color: colors.ink },
  addressText: { ...typography.caption, color: colors.inkSoft, marginTop: 2 },
  chevron: { fontSize: 12, color: colors.muted, marginLeft: spacing.sm },
  dropdownList: {
    marginTop: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    overflow: "hidden",
  },
  dropdownItem: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  dropdownItemActive: { backgroundColor: colors.primarySoft },
  paymentOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.button,
    borderWidth: 1.5,
    borderColor: colors.border,
    marginTop: spacing.sm,
  },
  paymentOptionActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  paymentOptionDisabled: { opacity: 0.6 },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  radioActive: { borderColor: colors.primary },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  paymentTitle: { ...typography.bodyBold, color: colors.ink },
  paymentSub: { ...typography.caption, color: colors.inkSoft, marginTop: 2 },
  merchantName: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: "700",
    marginBottom: spacing.sm,
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginVertical: 3,
    gap: spacing.sm,
  },
  itemName: { ...typography.body, color: colors.inkSoft, flex: 1 },
  itemPrice: { ...typography.bodyBold, color: colors.ink },
  freeText: { ...typography.bodyBold, color: colors.success },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  couponRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  couponApplied: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1 },
  couponBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.background,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.button,
    paddingLeft: spacing.md,
    height: 50,
    gap: spacing.sm,
    overflow: "hidden",
    flex: 1,
  },
  couponInput: { flex: 1, color: colors.ink, ...typography.bodyMedium, height: 50 },
  applyButton: {
    backgroundColor: colors.primary,
    height: 50,
    paddingHorizontal: spacing.lg,
    minWidth: 84,
    alignItems: "center",
    justifyContent: "center",
  },
  totalRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
  totalLabel: { ...typography.h3, color: colors.ink },
  totalValue: { ...typography.h2, color: colors.ink },
  notesInput: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.button,
    padding: spacing.md,
    minHeight: 64,
    textAlignVertical: "top",
    color: colors.ink,
    marginTop: spacing.xs,
    backgroundColor: colors.background,
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
    marginBottom: spacing.md,
    fontWeight: "600",
  },
  footer: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    ...shadow.floating,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    minHeight: 54,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.card,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
  },
  buttonDisabled: { opacity: 0.6 },
  primaryButtonText: { ...typography.h3, color: colors.white },
});
