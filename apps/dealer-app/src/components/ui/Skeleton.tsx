import React, { useEffect, useRef } from "react";
import { Animated, DimensionValue, StyleProp, View, ViewStyle } from "react-native";
import { COLORS, RADIUS } from "../../constants/theme";
import { useReducedMotion } from "../../lib/useReducedMotion";

interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

/** A soft pulsing block that stands in for content while it loads. */
export function Skeleton({ width = "100%", height = 14, radius = RADIUS.xs, style }: SkeletonProps) {
  const reduced = useReducedMotion();
  const pulse = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width, height, borderRadius: radius, backgroundColor: COLORS.surfaceRaised, opacity: pulse }, style]}
    />
  );
}

/** A list-row placeholder: thumbnail plus two lines of text. */
export function SkeletonRow() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 }}>
      <Skeleton width={44} height={62} radius={RADIUS.xs} />
      <View style={{ flex: 1, gap: 8 }}>
        <Skeleton width="60%" height={14} />
        <Skeleton width="35%" height={12} />
      </View>
      <Skeleton width={56} height={14} />
    </View>
  );
}
