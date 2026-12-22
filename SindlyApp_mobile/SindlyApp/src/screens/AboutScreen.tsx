import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { BUSINESS, CATEGORY_GROUPS, HOW_IT_WORKS, MISSION, URLS, WHY_SINDLY } from "../content/business";
import { ContactTile, openLink, PillHeader } from "../components/info";
import { colors, radius, spacing, typography } from "../theme/colors";

export function AboutScreen() {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: 40 }}>
      {/* Hero: warm cream, big wordmark, soft orange blob */}
      <View style={s.hero}>
        <View style={s.blobA} />
        <View style={s.blobB} />
        <Text style={s.eyebrow}>ABOUT US</Text>
        <Text style={s.wordmark}>Sindly</Text>
        <Text style={s.tagline}>{BUSINESS.tagline}</Text>
        <Text style={s.heroSub}>
          Hyperlocal delivery of groceries and everyday essentials, from stores in {BUSINESS.cities}.
        </Text>
      </View>

      <View style={s.body}>
        {/* Story */}
        <PillHeader label="Our story" />
        <View style={s.quote}>
          <Text style={s.quoteText}>{MISSION}</Text>
        </View>
        <Text style={s.p}>
          Sindly began in {BUSINESS.location.split(",")[0]} with a simple belief: the best store for your order is
          usually the one nearest to you. We started in Lucknow and Gorakhpur and are growing one neighbourhood at a time.
        </Text>

        {/* What we deliver */}
        <PillHeader label="What we deliver" style={{ marginTop: spacing.xl }} />
        {CATEGORY_GROUPS.map((g) => (
          <View key={g.title} style={{ marginBottom: spacing.lg }}>
            <Text style={s.groupTitle}>{g.title}</Text>
            <View style={s.chips}>
              {g.items.map((i) => (
                <View key={i} style={s.chip}>
                  <View style={s.chipDot} />
                  <Text style={s.chipText}>{i}</Text>
                </View>
              ))}
            </View>
          </View>
        ))}

        {/* How it works: vertical timeline */}
        <PillHeader label="How it works" style={{ marginTop: spacing.md }} />
        <View style={{ marginLeft: 6 }}>
          {HOW_IT_WORKS.map((st, i) => (
            <View key={st.title} style={s.stepRow}>
              <View style={s.stepRail}>
                <View style={s.stepNum}>
                  <Text style={s.stepNumText}>{i + 1}</Text>
                </View>
                {i < HOW_IT_WORKS.length - 1 && <View style={s.stepLine} />}
              </View>
              <View style={{ flex: 1, paddingBottom: spacing.lg }}>
                <Text style={s.stepTitle}>{st.title}</Text>
                <Text style={s.p}>{st.text}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Why Sindly: one big colour block + staggered pair */}
        <PillHeader label="Why Sindly" style={{ marginTop: spacing.md }} />
        <View style={s.bigCard}>
          <Ionicons name="storefront-outline" size={26} color={colors.white} />
          <Text style={s.bigTitle}>{WHY_SINDLY[0].title}</Text>
          <Text style={s.bigText}>{WHY_SINDLY[0].text}</Text>
        </View>
        <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "flex-start" }}>
          {[WHY_SINDLY[1], WHY_SINDLY[2]].map((w, i) => (
            <View key={w.title} style={[s.smallCard, { marginTop: i === 1 ? 18 : 0 }]}>
              <Text style={s.smallTitle}>{w.title}</Text>
              <Text style={s.smallText}>{w.text}</Text>
            </View>
          ))}
        </View>
        <View style={[s.smallCard, { marginTop: spacing.md, backgroundColor: colors.ink }]}>
          <Text style={[s.smallTitle, { color: colors.white }]}>{WHY_SINDLY[3].title}</Text>
          <Text style={[s.smallText, { color: "#CFCFCF" }]}>{WHY_SINDLY[3].text}</Text>
        </View>

        {/* Get in touch */}
        <PillHeader label="Get in touch" style={{ marginTop: spacing.xl }} />
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <ContactTile icon="call-outline" label="Call" sub={BUSINESS.phoneDisplay} tint="#CFF3E2" onPress={() => openLink(URLS.call)} />
          <ContactTile icon="logo-whatsapp" label="WhatsApp" sub={BUSINESS.whatsappDisplay} tint="#D7F5C9" onPress={() => openLink(URLS.whatsapp())} />
          <ContactTile icon="mail-outline" label="Email" sub="support" tint="#D6E6FF" onPress={() => openLink(URLS.mail())} />
        </View>
        <View style={s.infoRow}>
          <Ionicons name="globe-outline" size={18} color={colors.primary} />
          <Text style={s.infoText} onPress={() => openLink(BUSINESS.websiteUrl)}>{BUSINESS.website}</Text>
        </View>
        <View style={s.infoRow}>
          <Ionicons name="location-outline" size={18} color={colors.primary} />
          <Text style={s.infoText}>{BUSINESS.location}</Text>
        </View>
        <Text style={s.foot}>Made with care in Uttar Pradesh, India</Text>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: "#FFF3EA", paddingHorizontal: spacing.xl, paddingTop: spacing.xl, paddingBottom: 36, overflow: "hidden" },
  blobA: { position: "absolute", right: -50, top: -40, width: 190, height: 190, borderRadius: 95, backgroundColor: "#FFD9C2" },
  blobB: { position: "absolute", right: 40, bottom: -30, width: 90, height: 90, borderRadius: 45, backgroundColor: colors.primary, opacity: 0.9 },
  eyebrow: { ...typography.captionBold, color: colors.primaryDark, letterSpacing: 2 },
  wordmark: { fontSize: 52, lineHeight: 58, fontWeight: "900", color: colors.ink, letterSpacing: -1.5, marginTop: 6 },
  tagline: { fontSize: 20, fontWeight: "800", color: colors.primary, marginTop: 2 },
  heroSub: { ...typography.body, color: colors.inkSoft, marginTop: 12, maxWidth: 270 },
  body: { padding: spacing.lg, paddingTop: spacing.xl },
  quote: { borderLeftWidth: 4, borderLeftColor: colors.primary, paddingLeft: spacing.md, marginBottom: spacing.md },
  quoteText: { fontSize: 17, lineHeight: 26, fontWeight: "600", color: colors.ink },
  p: { ...typography.body, color: colors.inkSoft },
  groupTitle: { ...typography.captionBold, color: colors.inkSoft, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill },
  chipDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  chipText: { ...typography.bodyMedium, color: colors.ink },
  stepRow: { flexDirection: "row", gap: spacing.md },
  stepRail: { alignItems: "center" },
  stepNum: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  stepNumText: { color: colors.white, fontWeight: "800" },
  stepLine: { flex: 1, width: 2, backgroundColor: colors.primaryRing, marginVertical: 4 },
  stepTitle: { ...typography.h3, color: colors.ink, marginBottom: 2 },
  bigCard: { backgroundColor: colors.primary, borderRadius: 26, padding: spacing.xl, marginBottom: spacing.md },
  bigTitle: { fontSize: 20, fontWeight: "800", color: colors.white, marginTop: 10 },
  bigText: { ...typography.body, color: "#FFE9DA", marginTop: 6 },
  smallCard: { flex: 1, backgroundColor: colors.surface, borderRadius: 22, borderWidth: 1, borderColor: colors.border, padding: spacing.lg },
  smallTitle: { ...typography.h3, color: colors.ink },
  smallText: { ...typography.body, color: colors.inkSoft, marginTop: 6 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: spacing.md },
  infoText: { ...typography.bodyMedium, color: colors.ink },
  foot: { ...typography.caption, color: colors.muted, textAlign: "center", marginTop: spacing.xl },
});
