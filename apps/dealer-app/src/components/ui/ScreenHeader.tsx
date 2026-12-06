import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { COLORS, TYPE } from "../../constants/theme";
import { IconButton } from "./IconButton";
import { Tappable } from "./Tappable";

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  /**
   * "back" = chevron for pushed screens, "close" = X for modal flows
   * (buy, sell, create listing), "none" = no left button.
   */
  leading?: "back" | "close" | "none";
  onLeadingPress?: () => void;
  /** Optional right-side action, usually an IconButton. */
  trailing?: React.ReactNode;
  /** A short text action on the right ("Mark all read", "Done"), used instead of `trailing`. */
  trailingText?: string;
  onTrailingPress?: () => void;
  /** "large" = left-aligned 28pt title for top-level screens, "inline" = centered 17pt bar. */
  size?: "large" | "inline";
}

/**
 * The one header used by every screen, so back buttons, titles and actions
 * sit in the same place everywhere.
 */
export function ScreenHeader({
  title,
  subtitle,
  leading = "back",
  onLeadingPress,
  trailing: trailingNode,
  trailingText,
  onTrailingPress,
  size = "inline",
}: ScreenHeaderProps) {
  const router = useRouter();
  const handleLeading = onLeadingPress ?? (() => router.back());
  const trailing =
    trailingNode ??
    (trailingText ? (
      <Tappable onPress={onTrailingPress} pressScale={0.94} style={styles.textAction}>
        <Text style={styles.textActionLabel} numberOfLines={1}>
          {trailingText}
        </Text>
      </Tappable>
    ) : null);

  if (size === "large") {
    return (
      <View style={styles.largeWrap}>
        <View style={{ flex: 1 }}>
          <Text style={styles.largeTitle} accessibilityRole="header" numberOfLines={1}>
            {title}
          </Text>
          {!!subtitle && <Text style={styles.largeSubtitle}>{subtitle}</Text>}
        </View>
        {trailing}
      </View>
    );
  }

  return (
    <View style={styles.inlineWrap}>
      <View style={styles.side}>
        {leading !== "none" && (
          <IconButton
            icon={leading === "close" ? "close" : "chevron-back"}
            label={leading === "close" ? "Close" : "Back"}
            onPress={handleLeading}
          />
        )}
      </View>
      <View style={styles.center}>
        <Text style={styles.inlineTitle} accessibilityRole="header" numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={styles.inlineSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      <View style={[styles.side, { alignItems: "flex-end" }]}>{trailing}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  inlineWrap: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  side: { width: 104, justifyContent: "center" },
  textAction: { minHeight: 44, justifyContent: "center", paddingHorizontal: 8 },
  textActionLabel: { ...TYPE.callout, fontWeight: "600", color: COLORS.primaryText },
  center: { flex: 1, alignItems: "center" },
  inlineTitle: { ...TYPE.headline, fontSize: 17, color: COLORS.text },
  inlineSubtitle: { ...TYPE.caption, color: COLORS.textMuted, marginTop: 1 },
  largeWrap: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 8,
  },
  largeTitle: { ...TYPE.title1, color: COLORS.text },
  largeSubtitle: { ...TYPE.subhead, color: COLORS.textMuted, marginTop: 2 },
});
