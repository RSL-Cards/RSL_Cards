import React from "react";
import { StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { useRouter } from "expo-router";
import { COLORS, RADIUS, TYPE } from "../constants/theme";
import { useShowStatus } from "../hooks/useDashboard";
import { Tappable } from "./ui/Tappable";

/**
 * One calm line at the top of buy, sell, trade and expense saying which show
 * the entry goes into. Dealers who have never used shows see nothing: shows
 * are optional and a first deal shouldn't feel like it's missing a step.
 */
export function ShowPill({ style }: { style?: StyleProp<ViewStyle> }) {
  const router = useRouter();
  const { activeLog, usesShows, isLoading } = useShowStatus();
  if (isLoading) return null;

  if (activeLog) {
    return (
      <View style={[styles.pill, style]} accessibilityLabel={`Recording to ${activeLog.name}`}>
        <View style={[styles.dot, { backgroundColor: COLORS.success }]} />
        <Text style={styles.text} numberOfLines={1}>
          Recording to <Text style={styles.name}>{activeLog.name}</Text>
        </Text>
      </View>
    );
  }

  if (!usesShows) return null;

  return (
    <Tappable
      style={[styles.pill, style]}
      onPress={() => router.replace("/(tabs)")}
      accessibilityLabel="No show running. Start a show"
      accessibilityHint="Goes to Home, where you can start a show"
    >
      <View style={[styles.dot, { backgroundColor: COLORS.textMuted }]} />
      <Text style={styles.text} numberOfLines={1}>
        No show running
      </Text>
      <Text style={styles.action}>Start show</Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    maxWidth: "100%",
    gap: 8,
    minHeight: 32,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginHorizontal: 20,
    marginBottom: 12,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { ...TYPE.footnote, color: COLORS.textSecondary, flexShrink: 1 },
  name: { color: COLORS.text, fontWeight: "600" },
  action: { ...TYPE.footnote, color: COLORS.primaryText, fontWeight: "600" },
});
