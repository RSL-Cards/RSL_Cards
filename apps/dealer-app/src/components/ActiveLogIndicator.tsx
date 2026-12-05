import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../constants/theme";
import { useRouter } from "expo-router";
import { useActiveDailyLog } from "../hooks/useDashboard";
import { Tappable } from "./ui/Tappable";

export function ActiveLogIndicator() {
  const router = useRouter();
  const { data: activeLog } = useActiveDailyLog();

  return (
    <View style={styles.container}>
      {activeLog ? (
        <View style={[styles.row, styles.activeRow]} accessibilityLabel={`Recording to ${activeLog.name}`}>
          <View style={[styles.dot, { backgroundColor: COLORS.success }]} />
          <Text style={styles.text} numberOfLines={1}>
            Recording to <Text style={styles.strong}>{activeLog.name}</Text>
          </Text>
        </View>
      ) : (
        <Tappable
          style={[styles.row, styles.warningRow]}
          onPress={() => router.replace("/(tabs)")}
          pressScale={0.98}
          accessibilityLabel="No open log. Open a log before recording."
          accessibilityHint="Goes to Home to open a daily log"
        >
          <Ionicons name="alert-circle-outline" size={ICON_SIZE.sm} color={COLORS.warning} />
          <Text style={[styles.text, { flex: 1 }]} numberOfLines={2}>
            <Text style={styles.strong}>No open log.</Text> Open one before recording.
          </Text>
          <Text style={styles.link}>Open log</Text>
          <Ionicons name="chevron-forward" size={ICON_SIZE.sm} color={COLORS.primaryText} />
        </Tappable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 20,
    marginTop: 16,
    marginBottom: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  activeRow: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
  },
  warningRow: {
    backgroundColor: "rgba(251,191,36,0.08)",
    borderColor: "rgba(251,191,36,0.3)",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  text: {
    ...TYPE.footnote,
    color: COLORS.textSecondary,
    flexShrink: 1,
  },
  strong: {
    color: COLORS.text,
    fontWeight: "600",
  },
  link: {
    ...TYPE.footnote,
    fontWeight: "600",
    color: COLORS.primaryText,
  },
});
