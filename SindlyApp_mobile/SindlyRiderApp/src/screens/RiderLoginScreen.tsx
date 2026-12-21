import React, { useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { requestRiderOtp } from "../api/rider";
import { useRiderAuth } from "../context/RiderAuthContext";
import { colors, radius, spacing, typography } from "../theme/colors";

export function RiderLoginScreen() {
  const { loginWithOtp } = useRiderAuth();
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("9876500001");
  const [normalizedPhone, setNormalizedPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequestOtp = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await requestRiderOtp(phone.trim());
      setNormalizedPhone(res.phone_number);
      setStep("otp");
    } catch (e: any) {
      setError(e?.response?.data?.message || "Could not send OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    setError(null);
    setLoading(true);
    try {
      await loginWithOtp(normalizedPhone || phone.trim(), otp.trim());
    } catch (e: any) {
      setError(e?.response?.data?.message || "Login failed. Check OTP.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.brand}>Sindly Rider</Text>
        <Text style={styles.title}>
          {step === "phone" ? "Partner Login" : "Verify OTP"}
        </Text>
        <Text style={styles.subtitle}>
          {step === "phone"
            ? "Demo rider phones: 9876500001 or 9876500002"
            : `Enter the 6-digit OTP printed in Django terminal for ${normalizedPhone}`}
        </Text>

        {step === "phone" ? (
          <TextInput
            style={styles.input}
            placeholder="9876500001"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />
        ) : (
          <TextInput
            style={[styles.input, styles.otpInput]}
            placeholder="• • • • • •"
            keyboardType="number-pad"
            maxLength={6}
            value={otp}
            onChangeText={setOtp}
          />
        )}

        {error && <Text style={styles.error}>{error}</Text>}

        <TouchableOpacity
          style={styles.button}
          disabled={loading}
          onPress={step === "phone" ? handleRequestOtp : handleVerify}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>
              {step === "phone" ? "Send OTP" : "Verify & Go to Duty"}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
  },
  brand: { ...typography.h2, color: colors.primary },
  title: { ...typography.h1, color: colors.ink, marginTop: spacing.xs },
  subtitle: {
    ...typography.caption,
    color: colors.inkSoft,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    color: colors.ink,
  },
  otpInput: {
    textAlign: "center",
    letterSpacing: 6,
    fontWeight: "700",
  },
  error: { ...typography.caption, color: colors.danger, marginTop: spacing.sm },
  button: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: "center",
    marginTop: spacing.lg,
  },
  buttonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
});
