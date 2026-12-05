import React, { useState } from "react";
import { Image, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS } from "../../constants/theme";

interface CardThumbProps {
  /** Photo URL; when missing or broken a card-shaped placeholder is shown. */
  uri?: string | null;
  /** Width in points; height follows a trading card's 5:7 shape. */
  width?: number;
  /** "cover" fills the frame (lists); "contain" shows the whole photo (detail views of slabs). */
  fit?: "cover" | "contain";
  style?: StyleProp<ViewStyle>;
}

/**
 * A card photo at trading-card proportions. Without a photo it shows a quiet
 * card outline instead of initials, so lists look like a real collection.
 */
export function CardThumb({ uri, width = 44, fit = "cover", style }: CardThumbProps) {
  const [failed, setFailed] = useState(false);
  const height = Math.round((width * 7) / 5);
  const radius = width >= 120 ? RADIUS.md : RADIUS.xs;
  const showImage = !!uri && !failed;

  return (
    <View style={[styles.base, { width, height, borderRadius: radius }, style]}>
      {showImage ? (
        <Image
          source={{ uri: uri! }}
          style={{ width, height, borderRadius: radius }}
          resizeMode={fit}
          onError={() => setFailed(true)}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Ionicons
          name="image-outline"
          size={Math.max(16, Math.round(width * 0.38))}
          color={COLORS.textMuted}
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
});
