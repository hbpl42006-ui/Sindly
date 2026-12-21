/**
 * Sindly design system (single source of truth for every screen).
 * Brand primary #FF6A1A with tints/shades, warm neutrals and semantic colours.
 * Legacy key names (headerDark, cream, ink, ...) are kept so older screens keep
 * compiling; they now map to the new palette.
 */
export const colors = {
  // Brand
  primary: "#FF6A1A",
  primaryDark: "#E85A00", // pressed
  primaryLight: "#FF8A3D",
  primarySoft: "#FFF0E6", // tint for badges / backgrounds
  primaryRing: "#FFD2B8",

  // Neutrals
  background: "#FFFBF8", // warm white
  surface: "#FFFFFF",
  ink: "#1A1A1A", // text-primary
  inkSoft: "#6B6B6B", // text-secondary
  muted: "#9A9A9A", // placeholders / disabled
  border: "#F0F0F0",
  skeleton: "#F1EEEB",

  // Semantic
  success: "#1BA672",
  successSoft: "#E6F6EF",
  warning: "#F5A623",
  warningSoft: "#FFF5E0",
  danger: "#E74C3C",
  dangerSoft: "#FDECEA",
  rating: "#F2B600",

  // Legacy aliases (do not use in new code)
  headerDark: "#1A1A1A",
  headerMid: "#2B2B2B",
  cream: "#FFF8F2",
  creamDeep: "#FFF0E6",

  overlay: "rgba(26,26,26,0.45)",
  white: "#FFFFFF",
  glass: "rgba(255,255,255,0.92)",
};

/** 4px-based spacing scale */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  gutter: 20,
};

export const radius = {
  sm: 8,
  thumb: 12,
  button: 14,
  md: 14,
  card: 18,
  lg: 18,
  xl: 24,
  pill: 999,
};

/** Type scale: display-28, heading-20, subheading-16, body-14, caption-12 */
export const typography = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: "800" as const, letterSpacing: -0.4 },
  h1: { fontSize: 26, lineHeight: 32, fontWeight: "800" as const, letterSpacing: -0.3 },
  h2: { fontSize: 20, lineHeight: 26, fontWeight: "700" as const, letterSpacing: -0.2 },
  h3: { fontSize: 16, lineHeight: 22, fontWeight: "700" as const },
  subheading: { fontSize: 16, lineHeight: 22, fontWeight: "600" as const },
  body: { fontSize: 14, lineHeight: 20, fontWeight: "400" as const },
  bodyMedium: { fontSize: 14, lineHeight: 20, fontWeight: "500" as const },
  bodyBold: { fontSize: 14, lineHeight: 20, fontWeight: "600" as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "400" as const },
  captionBold: { fontSize: 12, lineHeight: 16, fontWeight: "600" as const },
};

/** Soft, felt-not-seen shadows */
const SHADOW_COLOR = "#000000";
export const shadow = {
  card: {
    shadowColor: SHADOW_COLOR,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  raised: {
    shadowColor: SHADOW_COLOR,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  floating: {
    shadowColor: SHADOW_COLOR,
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 8,
  },
};

/** Minimum touch target (pt) */
export const TOUCH = 44;
