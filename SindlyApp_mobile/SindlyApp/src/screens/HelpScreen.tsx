import { Ionicons } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { BUSINESS, FAQS, URLS } from "../content/business";
import { ContactTile, FaqItem, openLink, PillHeader } from "../components/info";
import { useAuth } from "../context/AuthContext";
import { AccountStackParamList } from "../navigation/types";
import { colors, radius, spacing, typography } from "../theme/colors";

type Props = NativeStackScreenProps<AccountStackParamList, "Help">;

export function HelpScreen({ navigation }: Props) {
  const { isAuthenticated } = useAuth();

  const quick: { icon: keyof typeof Ionicons.glyphMap; label: string; hint: string; onPress: () => void }[] = [
    {
      icon: "navigate-outline",
      label: "Track order",
      hint: "See live status",
      onPress: () => navigation.navigate(isAuthenticated ? "Orders" : "Login"),
    },
    {
      icon: "close-circle-outline",
      label: "Cancel order",
      hint: "Chat with us",
      onPress: () => openLink(URLS.whatsapp("Hi Sindly, I want to cancel my order. Order number: ")),
    },
    {
      icon: "refresh-circle-outline",
      label: "Refund status",
      hint: "How refunds work",
      onPress: () => navigation.navigate("WebPage", { title: "Cancellation & Refund", url: URLS.refund }),
    },
    {
      icon: "card-outline",
      label: "Payment issue",
      hint: "Chat with us",
      onPress: () => openLink(URLS.whatsapp("Hi Sindly, I have a payment issue. Order number: ")),
    },
    {
      icon: "alert-circle-outline",
      label: "Report a problem",
      hint: "Email us",
      onPress: () => openLink(URLS.mail("Problem with my Sindly order")),
    },
    {
      icon: "star-outline",
      label: "Rate us",
      hint: "Share feedback",
      onPress: () => openLink(URLS.mail("My feedback on Sindly")),
    },
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 48 }}>
      <Text style={s.title}>How can we help?</Text>
      <Text style={s.sub}>A real person from the Sindly team replies — usually within a few hours.</Text>

      <PillHeader label="Get in touch" style={{ marginTop: spacing.lg }} />
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <ContactTile icon="call-outline" label="Call us" sub={BUSINESS.phoneDisplay} tint="#CFF3E2" onPress={() => openLink(URLS.call)} />
        <ContactTile icon="logo-whatsapp" label="WhatsApp" sub="Chat now" tint="#D7F5C9" onPress={() => openLink(URLS.whatsapp())} />
        <ContactTile icon="mail-outline" label="Email" sub="Send mail" tint="#D6E6FF" onPress={() => openLink(URLS.mail())} />
      </View>

      <PillHeader label="Quick help" style={{ marginTop: spacing.xl }} />
      <View style={s.grid}>
        {quick.map((q) => (
          <TouchableOpacity key={q.label} activeOpacity={0.85} onPress={q.onPress} style={s.quick}>
            <Ionicons name={q.icon} size={24} color={colors.primary} />
            <Text style={s.quickLabel}>{q.label}</Text>
            <Text style={s.quickHint}>{q.hint}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <PillHeader label="Common questions" style={{ marginTop: spacing.xl }} />
      {FAQS.map((f) => (
        <FaqItem key={f.q} q={f.q} a={f.a} />
      ))}

      <TouchableOpacity activeOpacity={0.9} style={s.cta} onPress={() => openLink(URLS.whatsapp("Hi Sindly, I need help with "))}>
        <View style={{ flex: 1 }}>
          <Text style={s.ctaTitle}>Still stuck?</Text>
          <Text style={s.ctaSub}>Chat with us on WhatsApp</Text>
        </View>
        <View style={s.ctaBtn}>
          <Ionicons name="logo-whatsapp" size={20} color={colors.ink} />
        </View>
      </TouchableOpacity>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 28, fontWeight: "900", color: colors.ink, letterSpacing: -0.5 },
  sub: { ...typography.body, color: colors.inkSoft, marginTop: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  quick: {
    width: "48.5%",
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    padding: spacing.md,
    gap: 2,
  },
  quickLabel: { ...typography.bodyBold, color: colors.ink, marginTop: 6 },
  quickHint: { ...typography.caption, color: colors.inkSoft },
  cta: { flexDirection: "row", alignItems: "center", backgroundColor: colors.ink, borderRadius: 24, padding: spacing.lg, marginTop: spacing.xl },
  ctaTitle: { fontSize: 18, fontWeight: "800", color: colors.white },
  ctaSub: { ...typography.body, color: "#CFCFCF", marginTop: 2 },
  ctaBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: "#7BE0A8", alignItems: "center", justifyContent: "center" },
});
