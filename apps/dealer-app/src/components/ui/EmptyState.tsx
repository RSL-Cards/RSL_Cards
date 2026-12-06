import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, ICON_SIZE, TYPE } from "../../constants/theme";
import { FadeInView } from "./FadeInView";

interface EmptyStateProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message?: string;
  /** Optional call to action, usually a Button. */
  action?: React.ReactNode;
}

/** What a list shows when there is nothing in it yet: icon, one line, one action. */
export function EmptyState({ icon, title, message, action }: EmptyStateProps) {
  return (
    <FadeInView style={styles.wrap}>
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={ICON_SIZE.xl} color={COLORS.textSecondary} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {!!message && <Text style={styles.message}>{message}</Text>}
      {!!action && <View style={{ marginTop: 20 }}>{action}</View>}
    </FadeInView>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingVertical: 48, paddingHorizontal: 32 },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: { ...TYPE.headline, color: COLORS.text, textAlign: "center" },
  message: { ...TYPE.subhead, color: COLORS.textMuted, textAlign: "center", marginTop: 6 },
});
