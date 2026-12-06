import React from "react";
import { StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, ICON_SIZE } from "../../constants/theme";
import { Tappable } from "./Tappable";

interface IconButtonProps {
  icon: keyof typeof Ionicons.glyphMap;
  /** Required: what the button does, read by screen readers ("Close", "Delete card"). */
  label: string;
  onPress: () => void;
  color?: string;
  size?: number;
  /** "plain" = icon only, "filled" = icon on a raised circle. */
  variant?: "plain" | "filled";
  /** Unread count shown as a small red badge; hidden when 0. */
  badge?: number;
  /** Badge fill, e.g. COLORS.warning for a pending count. Defaults to brand red. */
  badgeColor?: string;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}

/** A 44×44 icon-only button with an accessible label and optional count badge. */
export function IconButton({
  icon,
  label,
  onPress,
  color = COLORS.text,
  size = ICON_SIZE.lg,
  variant = "plain",
  badge = 0,
  badgeColor,
  style,
  disabled,
}: IconButtonProps) {
  return (
    <Tappable
      onPress={onPress}
      disabled={disabled}
      pressScale={0.92}
      accessibilityLabel={badge > 0 ? `${label}, ${badge} new` : label}
      style={[styles.base, variant === "filled" && styles.filled, style]}
    >
      <Ionicons name={icon} size={size} color={color} />
      {badge > 0 && (
        <View style={[styles.badge, badgeColor ? { backgroundColor: badgeColor } : null]}>
          <Text style={styles.badgeText}>{badge > 9 ? "9+" : badge}</Text>
        </View>
      )}
    </Tappable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  filled: {
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  badge: {
    position: "absolute",
    top: 2,
    right: 0,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: COLORS.brand,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: COLORS.background,
  },
  badgeText: {
    color: COLORS.white,
    fontSize: 12,
    lineHeight: 14,
    fontWeight: "700",
  },
});
