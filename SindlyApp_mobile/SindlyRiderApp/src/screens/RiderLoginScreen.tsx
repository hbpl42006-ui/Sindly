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
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequestOtp = async () => {
    setError(null);
    setLoading(true);
    try {
      await requestRiderOtp(email.trim().toLowerCase());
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
      await loginWithOtp(email.trim().toLowerCase(), otp.trim());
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
          {step === "email" ? "Partner Login" : "Verify OTP"}
        </Text>
        <Text style={styles.subtitle}>
          {step === "email"
            ? "Enter the email address registered for your rider account. We will send you a 6-digit code."
            : `Enter the 6-digit code we emailed to ${email.trim().toLowerCase()}. Check spam if you don't see it.`}
        </Text>

        {step === "email" ? (
          <TextInput
            style={styles.input}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            onChangeText={setEmail}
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
          onPress={step === "email" ? handleRequestOtp : handleVerify}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>
              {step === "email" ? "Send OTP" : "Verify & Go to Duty"}
            </Text>
          )}
        </TouchableOpacity>
        {step === "otp" && (
          <TouchableOpacity disabled={loading} onPress={() => { setOtp(""); setError(null); setStep("email"); }}>
            <Text style={styles.link}>Use a different email</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    padding: spacing.lg,
    backgroundColor: colors.primary,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 28,
    padding: spacing.xl,
    elevation: 10,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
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
    height: 54,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: "#FAFAFA",
    borderRadius: 16,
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
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
    marginTop: spacing.lg,
  },
  link: { ...typography.caption, color: colors.primary, textAlign: "center", marginTop: spacing.md, fontWeight: "700" },
  buttonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
});
