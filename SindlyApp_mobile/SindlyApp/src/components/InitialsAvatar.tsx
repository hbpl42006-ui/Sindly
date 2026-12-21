import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { colors, radius } from "../theme/colors";

interface Props {
  name: string;
  imageUrl?: string | null;
  size?: number;
  round?: boolean;
}

/**
 * Loads image_url when present; falls back to a colored circle with
 * the name's initials when blank or on load failure. Seeded demo
 * data intentionally ships blank image_urls, so initials are the
 * expected default appearance, not a bug (documentation: Image
 * handling section).
 */
export function InitialsAvatar({ name, imageUrl, size = 48, round }: Props) {
  const [failed, setFailed] = React.useState(false);
  const initials = getInitials(name);
  const r = round ? size / 2 : radius.thumb;
  const showImage = !!imageUrl && !failed;

  return (
    <View
      style={[
        styles.container,
        { width: size, height: size, borderRadius: r },
      ]}
    >
      {showImage ? (
        <Image
          source={{ uri: imageUrl! }}
          style={{ width: size, height: size, borderRadius: r }}
          onError={() => setFailed(true)}
        />
      ) : (
        <Text style={[styles.initials, { fontSize: size * 0.38 }]}>{initials}</Text>
      )}
    </View>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.primaryRing,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  initials: {
    color: colors.primaryDark,
    fontWeight: "800",
  },
});
