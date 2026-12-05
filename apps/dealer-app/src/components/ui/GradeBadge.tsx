import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { COLORS, RADIUS } from "../../constants/theme";

interface GradeBadgeProps {
  /** e.g. "PSA 10", "BGS 9.5", "Raw". Underscores are shown as spaces. */
  grade?: string | null;
  size?: "sm" | "md";
}

/** One consistent grade label: graded cards in amber, raw cards in neutral grey. */
export function GradeBadge({ grade, size = "sm" }: GradeBadgeProps) {
  if (!grade) return null;
  const label = grade.replace(/_/g, " ").trim();
  const isRaw = /^raw$/i.test(label) || label === "";
  return (
    <View
      style={[styles.base, size === "md" && styles.md, isRaw ? styles.raw : styles.graded]}
      accessibilityLabel={isRaw ? "Raw card" : `Grade ${label}`}
    >
      <Text style={[styles.text, size === "md" && styles.textMd, { color: isRaw ? COLORS.textSecondary : COLORS.warning }]}>
        {isRaw ? "RAW" : label.toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  md: { paddingHorizontal: 8, paddingVertical: 3 },
  graded: { backgroundColor: "rgba(251,191,36,0.12)", borderColor: "rgba(251,191,36,0.35)" },
  raw: { backgroundColor: COLORS.surfaceRaised, borderColor: COLORS.border },
  text: { fontSize: 12, lineHeight: 15, fontWeight: "700", letterSpacing: 0.3 },
  textMd: { fontSize: 14, lineHeight: 18 },
});
