import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Linking, Alert, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from "react-native";
import { colors, radius, spacing, typography } from "../theme/colors";

export async function openLink(url: string, failMessage = "Could not open this link on your phone.") {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert("Unable to open", failMessage);
  }
}

/** Sindly section header: a pill with a filled brand dot (our signature bullet). */
export function PillHeader({ label, style }: { label: string; style?: ViewStyle }) {
  return (
    <View style={[s.pillHeader, style]}>
      <View style={s.dot} />
      <Text style={s.pillText}>{label}</Text>
    </View>
  );
}

export function SindlyDot({ size = 8, color = colors.primary }: { size?: number; color?: string }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

/** Large tap target used for Call / WhatsApp / Email. */
export function ContactTile({
  icon,
  label,
  sub,
  tint,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  sub: string;
  tint: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={[s.tile, { borderColor: tint }]}>
      <View style={[s.tileIcon, { backgroundColor: tint }]}>
        <Ionicons name={icon} size={20} color={colors.ink} />
      </View>
      <Text style={s.tileLabel}>{label}</Text>
      <Text style={s.tileSub} numberOfLines={1}>
        {sub}
      </Text>
    </TouchableOpacity>
  );
}

export function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <TouchableOpacity activeOpacity={0.9} onPress={() => setOpen((o) => !o)} style={[s.faq, open && s.faqOpen]}>
      <View style={s.faqHead}>
        <Text style={s.faqQ}>{q}</Text>
        <Ionicons name={open ? "remove" : "add"} size={20} color={colors.primary} />
      </View>
      {open && <Text style={s.faqA}>{a}</Text>}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  pillHeader: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    marginBottom: spacing.md,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  pillText: { ...typography.captionBold, color: colors.primaryDark, letterSpacing: 0.6, textTransform: "uppercase" },
  tile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1.5,
    padding: spacing.md,
    minHeight: 112,
  },
  tileIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  tileLabel: { ...typography.bodyBold, color: colors.ink },
  tileSub: { ...typography.caption, color: colors.inkSoft, marginTop: 2 },
  faq: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  faqOpen: { borderColor: colors.primaryRing, backgroundColor: colors.primarySoft },
  faqHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  faqQ: { ...typography.bodyBold, color: colors.ink, flex: 1 },
  faqA: { ...typography.body, color: colors.inkSoft, marginTop: 10 },
});
