import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { extractApiError } from "../../api/errors";
import { colors, spacing } from "../../theme/colors";
import { useMerchant } from "../MerchantContext";
import { Button, Field, s } from "../ui";

export function MerchantLoginScreen() {
  const { login, closeLogin } = useMerchant();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError("Enter your merchant email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
    } catch (e) {
      setError(extractApiError(e, "Login failed. Check your email and password."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.xl, flexGrow: 1, justifyContent: "center" }} keyboardShouldPersistTaps="handled">
          <Text style={[s.h2, { fontSize: 26, marginBottom: 4 }]}>Merchant Login</Text>
          <Text style={[s.body, { marginBottom: spacing.xl }]}>
            Sign in to manage your store, orders and products.
          </Text>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
            placeholder="store@example.com"
          />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry placeholder="Password" />
          {error && <Text style={s.error}>{error}</Text>}
          <Button title="Sign in" onPress={submit} loading={busy} />
          <TouchableOpacity onPress={closeLogin} style={{ marginTop: spacing.xl, alignItems: "center" }}>
            <Text style={{ color: colors.primary, fontWeight: "700" }}>← Back to shopping</Text>
          </TouchableOpacity>
          <View style={{ height: spacing.xl }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
