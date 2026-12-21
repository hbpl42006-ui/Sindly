/**
 * Sindly brand palette — YumQuick-inspired warm delivery theme.
 * Primary brand orange (#FF6A1A) paired with rich dark brown/maroon
 * headers and warm cream backgrounds.
 */
export const colors = {
  primary: "#FF6A1A",
  primaryDark: "#E85A0C",
  primaryLight: "#FF8A3D",
  primarySoft: "#FFF0E6",

  // YumQuick-inspired warm header & surface tones
  headerDark: "#2E1510",
  headerMid: "#4A2118",
  cream: "#FFF8F2",
  creamDeep: "#FDEEE2",

  ink: "#261815",
  inkSoft: "#634C46",
  background: "#FCF6F0",
  surface: "#FFFFFF",
  border: "#EFE2D7",

  success: "#2E9B4F",
  successSoft: "#E9F7EE",
  danger: "#D64545",
  dangerSoft: "#FDECEC",
  warning: "#D98A00",
  warningSoft: "#FFF6E0",
  muted: "#9E8B85",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 8,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
};

export const typography = {
  h1: { fontSize: 26, fontWeight: "800" as const },
  h2: { fontSize: 20, fontWeight: "700" as const },
  h3: { fontSize: 16, fontWeight: "700" as const },
  body: { fontSize: 14, fontWeight: "400" as const },
  bodyBold: { fontSize: 14, fontWeight: "600" as const },
  caption: { fontSize: 12, fontWeight: "400" as const },
};

export const shadow = {
  card: {
    shadowColor: "#2E1510",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  floating: {
    shadowColor: "#2E1510",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 8,
  },
};
