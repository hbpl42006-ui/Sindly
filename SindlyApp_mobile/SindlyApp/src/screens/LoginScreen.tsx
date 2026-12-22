import { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { extractApiError } from "../api/errors";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { AccountStackParamList } from "../navigation/types";
import { colors, radius, spacing, typography } from "../theme/colors";

type Props = NativeStackScreenProps<AccountStackParamList, "Login">;

export function LoginScreen({ navigation }: Props) {
  const { requestOtp, verifyOtpAndLogin } = useAuth();
  const { mergeAfterLogin } = useCart();

  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [normalizedEmail, setNormalizedEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleSendOtp = async () => {
    setError(null);
    const cleaned = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setError("Please enter a valid email address.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await requestOtp(cleaned);
      setNormalizedEmail(res.email);
      setCooldown(res.resend_cooldown_seconds);
      setOtp("");
      setStep("otp");
    } catch (e) {
      setError(extractApiError(e, "Could not send OTP. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  const finishLogin = () => {
    navigation.popToTop();
  };

  const promptCartMergeConflict = (
    guestId: string | null,
    userMerchant: string,
    userQty: number,
    guestMerchant: string,
    guestQty: number
  ) => {
    Alert.alert(
      "Different stores in cart",
      `Your account cart has ${userQty} item(s) from ${userMerchant || "another store"}, while your guest cart has ${guestQty} item(s) from ${guestMerchant || "a different store"}.\n\nWhich cart would you like to keep?`,
      [
        {
          text: "Keep Account Cart",
          style: "cancel",
          onPress: async () => {
            try {
              await mergeAfterLogin(guestId, "keep_user");
            } finally {
              finishLogin();
            }
          },
        },
        {
          text: "Use Guest Cart",
          style: "destructive",
          onPress: async () => {
            try {
              await mergeAfterLogin(guestId, "replace_with_guest");
            } finally {
              finishLogin();
            }
          },
        },
      ],
      { cancelable: false }
    );
  };

  const handleVerifyOtp = async () => {
    setError(null);
    const cleanedOtp = otp.trim();
    if (cleanedOtp.length < 4) {
      setError("Please enter the 6-digit OTP.");
      return;
    }

    setSubmitting(true);
    try {
      const loginRes = await verifyOtpAndLogin(normalizedEmail || email.trim().toLowerCase(), cleanedOtp);

      if (loginRes.hasGuestCart) {
        try {
          const mergeRes = await mergeAfterLogin(loginRes.guestId, "merge");
          if (!mergeRes.ok) {
            const { user_cart, guest_cart } = mergeRes.conflict.conflict;
            promptCartMergeConflict(
              loginRes.guestId,
              user_cart.merchant_name,
              user_cart.total_quantity,
              guest_cart.merchant_name,
              guest_cart.total_quantity
            );
            return;
          }
          if (mergeRes.adjustedItems.length > 0) {
            Alert.alert(
              "Cart updated",
              "Some merged item quantities were adjusted based on available stock.",
              [{ text: "OK", onPress: finishLogin }]
            );
            return;
          }
        } catch {
          // Login already succeeded; proceed to account screen.
        }
      }

      finishLogin();
    } catch (e) {
      setError(extractApiError(e, "Invalid OTP. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          {step === "email" ? (
            <>
              <Text style={styles.title}>Login or Sign up</Text>
              <Text style={styles.subtitle}>
                Enter your email address to receive a 6-digit OTP.
              </Text>

              <Text style={styles.label}>Email address</Text>
              <TextInput
                style={styles.input}
                placeholder="you@example.com"
                placeholderTextColor={colors.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                value={email}
                onChangeText={setEmail}
                editable={!submitting}
                onSubmitEditing={handleSendOtp}
                autoFocus
              />

              {error && <Text style={styles.errorText}>{error}</Text>}

              <TouchableOpacity
                style={[styles.button, submitting && styles.buttonDisabled]}
                onPress={handleSendOtp}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.buttonText}>Send OTP</Text>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.title}>Verify OTP</Text>
              <Text style={styles.subtitle}>
                OTP sent to your email. Enter the 6-digit code sent to{" "}
                <Text style={styles.bold}>{normalizedEmail}</Text>.
              </Text>
              <Text style={styles.devHint}>
                Can&apos;t find it? Check your spam or promotions folder.
              </Text>

              <Text style={styles.label}>6-digit OTP</Text>
              <TextInput
                style={[styles.input, styles.otpInput]}
                placeholder="• • • • • •"
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                maxLength={6}
                value={otp}
                onChangeText={setOtp}
                editable={!submitting}
                autoFocus
              />

              {error && <Text style={styles.errorText}>{error}</Text>}

              <TouchableOpacity
                style={[styles.button, submitting && styles.buttonDisabled]}
                onPress={handleVerifyOtp}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.buttonText}>Verify & Continue</Text>
                )}
              </TouchableOpacity>

              <View style={styles.footerRow}>
                <TouchableOpacity
                  onPress={() => {
                    setStep("email");
                    setError(null);
                    setOtp("");
                  }}
                >
                  <Text style={styles.linkText}>Change email</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  disabled={cooldown > 0 || submitting}
                  onPress={handleSendOtp}
                >
                  <Text
                    style={[
                      styles.linkText,
                      (cooldown > 0 || submitting) && styles.linkDisabled,
                    ]}
                  >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    padding: spacing.lg,
    flexGrow: 1,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
  },
  title: {
    ...typography.h2,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.body,
    color: colors.inkSoft,
    marginBottom: spacing.md,
    lineHeight: 20,
  },
  bold: {
    fontWeight: "700",
    color: colors.ink,
  },
  devHint: {
    ...typography.caption,
    color: colors.primaryDark,
    backgroundColor: "#FFF3EC",
    padding: spacing.sm,
    borderRadius: radius.sm,
    marginBottom: spacing.lg,
  },
  label: {
    ...typography.bodyBold,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  phoneRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  prefixBox: {
    height: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    justifyContent: "center",
  },
  prefixText: {
    ...typography.bodyBold,
    color: colors.ink,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.surface,
  },
  phoneInput: {
    flex: 1,
  },
  otpInput: {
    letterSpacing: 6,
    textAlign: "center",
    fontSize: 20,
    fontWeight: "700",
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
    marginTop: spacing.sm,
  },
  button: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: "center",
    marginTop: spacing.lg,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: colors.white,
    fontWeight: "700",
    fontSize: 15,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.lg,
  },
  linkText: {
    ...typography.bodyBold,
    color: colors.primary,
  },
  linkDisabled: {
    color: colors.muted,
  },
});
