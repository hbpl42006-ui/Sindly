import { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, AppState, BackHandler, Linking, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { WebView } from "react-native-webview";
import { fetchOrderDetail, fetchPaymentStatus } from "../api/orders";
import { useCart } from "../context/CartContext";
import { CartStackParamList } from "../navigation/types";
import { colors, spacing, typography } from "../theme/colors";

type Props = NativeStackScreenProps<CartStackParamList, "OnlinePayment">;

const RETURN_MARKER = "/payments/cashfree/return/";
const POLL_MS = 2000;
const POLL_MAX = 30; // ~60s, backend also reconciles with Cashfree on each poll

/** Opens UPI / wallet app links (upi://, phonepe://, tez://, paytmmp://, intent://) in the installed app. */
async function openExternalApp(url: string) {
  let target = url;
  if (url.startsWith("intent:")) {
    // intent://<path>#Intent;scheme=upi;package=...;end  ->  upi://<path>
    const scheme = /;scheme=([^;]+);/.exec(url)?.[1];
    const fallback = /S\.browser_fallback_url=([^;]+)/.exec(url)?.[1];
    const body = url.slice("intent://".length).split("#Intent")[0];
    target = scheme ? `${scheme}://${body}` : fallback ? decodeURIComponent(fallback) : url;
  }
  try {
    await Linking.openURL(target);
  } catch {
    Alert.alert(
      "App not found",
      "We could not open that payment app. Please pick another option such as another UPI app, UPI ID or card."
    );
  }
}

function checkoutHtml(sessionId: string, mode: "sandbox" | "production") {
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">
<script src="https://sdk.cashfree.com/js/v3/cashfree.js"></script></head>
<body style="font-family:sans-serif;text-align:center;padding-top:40px;color:#555">Opening secure payment…
<script>
  var cf = Cashfree({ mode: ${JSON.stringify(mode)} });
  cf.checkout({ paymentSessionId: ${JSON.stringify(sessionId)}, redirectTarget: "_self" });
</script></body></html>`;
}

export function OnlinePaymentScreen({ navigation, route }: Props) {
  const { order, session } = route.params;
  const { refresh: refreshCart } = useCart();
  const [verifying, setVerifying] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const finishing = useRef(false);

  const verify = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    setVerifying(true);
    try {
      for (let i = 0; i < POLL_MAX; i++) {
        try {
          const s = await fetchPaymentStatus(order.id);
          if (s.is_final) {
            if (s.payment_status === "paid") {
              const fresh = await fetchOrderDetail(order.id);
              navigation.replace("OrderConfirmation", { order: fresh });
            } else {
              await refreshCart(); // backend restored the cart
              setFailed("Payment was not completed. Your cart is saved — you can try again.");
            }
            return;
          }
        } catch {
          /* transient network error: keep polling */
        }
        await new Promise((r) => setTimeout(r, POLL_MS));
      }
      setFailed("We could not confirm your payment yet. If money was deducted it will be reflected in My Orders shortly.");
    } finally {
      setVerifying(false);
      finishing.current = false;
    }
  }, [navigation, order.id, refreshCart]);

  // Coming back from PhonePe / GPay etc.: check once whether the payment already completed.
  useEffect(() => {
    const sub = AppState.addEventListener("change", async (state) => {
      if (state !== "active" || finishing.current) return;
      try {
        const st = await fetchPaymentStatus(order.id);
        if (!st.is_final) return;
        if (st.payment_status === "paid") {
          navigation.replace("OrderConfirmation", { order: await fetchOrderDetail(order.id) });
        } else {
          await refreshCart();
          setFailed("Payment was not completed. Your cart is saved — you can try again.");
        }
      } catch {
        /* keep the checkout page open */
      }
    });
    return () => sub.remove();
  }, [navigation, order.id, refreshCart]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      Alert.alert("Cancel payment?", "Your payment is not complete yet.", [
        { text: "Keep paying", style: "cancel" },
        { text: "Check status", onPress: verify },
      ]);
      return true;
    });
    return () => sub.remove();
  }, [verify]);

  if (failed) {
    return (
      <View style={styles.centered}>
        <Text style={styles.title}>Payment not completed</Text>
        <Text style={styles.sub}>{failed}</Text>
        <TouchableOpacity style={styles.button} onPress={() => navigation.replace("Checkout")}>
          <Text style={styles.buttonText}>Try again</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.popToTop()}>
          <Text style={styles.link}>Back to cart</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (verifying) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.sub}>Confirming your payment…</Text>
      </View>
    );
  }

  return (
    <WebView
      originWhitelist={["*"]}
      source={{
        html: checkoutHtml(session.payment_session_id, session.environment === "PRODUCTION" ? "production" : "sandbox"),
        baseUrl: "https://sdk.cashfree.com",
      }}
      javaScriptEnabled
      domStorageEnabled
      setSupportMultipleWindows={false}
      startInLoadingState
      onShouldStartLoadWithRequest={(req) => {
        if (req.url.includes(RETURN_MARKER)) {
          verify();
          return false;
        }
        // Web pages stay inside the WebView; UPI / app deep links open the installed app.
        if (/^(https?:|about:|data:|blob:)/i.test(req.url)) return true;
        openExternalApp(req.url);
        return false;
      }}
      onNavigationStateChange={(nav) => {
        if (nav.url.includes(RETURN_MARKER)) verify();
      }}
    />
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg, backgroundColor: colors.background },
  title: { ...typography.h2, marginBottom: spacing.sm, color: colors.ink },
  sub: { textAlign: "center", color: colors.inkSoft, marginVertical: spacing.md },
  button: { backgroundColor: colors.primary, paddingHorizontal: 32, paddingVertical: 14, borderRadius: 12, marginTop: spacing.md },
  buttonText: { color: colors.white, fontWeight: "700" },
  link: { color: colors.primary, marginTop: spacing.lg },
});
