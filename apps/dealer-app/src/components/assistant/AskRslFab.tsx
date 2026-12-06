import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { COLORS, ICON_SIZE, MOTION } from "../../constants/theme";
import { Tappable } from "../ui/Tappable";
import { useReducedMotion } from "../../lib/useReducedMotion";

interface AskRslFabProps {
  onPress: () => void;
}

/** Height of the custom tab bar above the home indicator (see app/(tabs)/_layout.tsx). */
const TAB_BAR_HEIGHT = 64;

/**
 * Compact "Ask RSL" button for the main tabs. It sits just above the tab bar,
 * uses a raised neutral surface so it doesn't compete with BUY, and pops in.
 */
export const AskRslFab: React.FC<AskRslFabProps> = ({ onPress }) => {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const enter = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    if (reduced) return;
    Animated.spring(enter, { toValue: 1, useNativeDriver: true, ...MOTION.spring, delay: 250 } as any).start();
  }, []);

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        {
          bottom: TAB_BAR_HEIGHT + Math.max(insets.bottom, 12) + 12,
          opacity: enter,
          transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }],
        },
      ]}
    >
      <Tappable
        onPress={onPress}
        haptic="press"
        pressScale={0.94}
        accessibilityLabel="Ask RSL assistant"
        accessibilityHint="Ask about your inventory, profit and card prices"
        style={styles.fab}
      >
        <Ionicons name="sparkles" size={ICON_SIZE.md} color={COLORS.primaryText} />
        <Text style={styles.text}>Ask RSL</Text>
      </Tappable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    right: 16,
    zIndex: 9999,
  },
  fab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  text: {
    color: COLORS.text,
    fontWeight: "600",
    fontSize: 15,
  },
});
