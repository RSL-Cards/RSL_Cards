import React, { useEffect, useRef } from "react";
import { Animated, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Stack } from "expo-router";

import { COLORS, ICON_SIZE, MOTION, RADIUS, TYPE } from "../../src/constants/theme";
import { useDealTabStore } from "../../src/stores/dealTabStore";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { useReducedMotion } from "../../src/lib/useReducedMotion";

export default function BuyLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COLORS.background } }}>
      <Stack.Screen name="scan" />
      <Stack.Screen name="comps" />
      <Stack.Screen name="price" />
      <Stack.Screen name="payment" />
      <Stack.Screen name="confirm" />
    </Stack>
  );
}

interface BuyStepHeaderProps {
  /** Short name of this step, e.g. "Scan card". */
  title: string;
  step: number;
  total?: number;
  /** "close" leaves the buy flow, "back" goes to the previous step. */
  leading?: "back" | "close" | "none";
  onLeadingPress?: () => void;
  trailing?: React.ReactNode;
}

/**
 * Header shared by every buy step: a calm title, "Step n of m" underneath and a
 * thin progress bar that eases forward from the previous step.
 */
export function BuyStepHeader({
  title,
  step,
  total = 5,
  leading = "back",
  onLeadingPress,
  trailing,
}: BuyStepHeaderProps) {
  const reduced = useReducedMotion();
  const target = Math.max(0, Math.min(1, step / total));
  const from = Math.max(0, Math.min(1, (step - 1) / total));
  const progress = useRef(new Animated.Value(from)).current;
  // Scan (step 1) always starts a real deal; later steps belong to the newest tab.
  const isPractice = useDealTabStore((s) => step > 1 && !!s.tabs[s.tabs.length - 1]?.practice);

  useEffect(() => {
    if (reduced) {
      progress.setValue(target);
      return;
    }
    Animated.timing(progress, {
      toValue: target,
      duration: MOTION.slow,
      useNativeDriver: true,
    }).start();
  }, [target, reduced]);

  return (
    <View>
      <ScreenHeader
        title={title}
        subtitle={isPractice ? `Practice · Step ${step} of ${total}` : `Step ${step} of ${total}`}
        leading={leading}
        onLeadingPress={onLeadingPress}
        trailing={trailing}
      />
      <View
        style={stepStyles.track}
        accessibilityRole="progressbar"
        accessibilityLabel={`Step ${step} of ${total}`}
        accessibilityValue={{ min: 0, max: total, now: step }}
      >
        <Animated.View style={[stepStyles.fill, { transform: [{ scaleX: progress }] }]} />
      </View>
      {isPractice ? (
        <View style={stepStyles.practice} accessibilityRole="text">
          <Ionicons name="school-outline" size={ICON_SIZE.sm} color={COLORS.primaryText} />
          <Text style={stepStyles.practiceText}>Practice with a sample card. Nothing is saved.</Text>
        </View>
      ) : null}
    </View>
  );
}

/** Sticky bottom bar for a step's main action; sits above the home indicator. */
export function BuyFooter({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[stepStyles.footer, style]}>{children}</View>;
}

/** "PSA 10" from a batch-scan grade key like "PSA_10"; "Raw" when ungraded. */
export function batchGradeLabel(card: any): string {
  const key = card?.gradeKey;
  if (!key || String(key).toUpperCase() === "RAW") return "Raw";
  return String(key).replace(/_/g, " ");
}

/** Photo for a batch-scanned card, when the scan returned one. */
export function batchCardPhoto(card: any): string | undefined {
  return card?.image_url || card?.imageUrl || card?.image?.imageUrl || card?.photos?.[0] || undefined;
}

const stepStyles = StyleSheet.create({
  practice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 4,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
    backgroundColor: `${COLORS.primary}1F`,
  },
  practiceText: { ...TYPE.footnote, color: COLORS.text, flexShrink: 1 },
  track: {
    height: 4,
    marginHorizontal: 20,
    marginBottom: 4,
    borderRadius: 2,
    backgroundColor: COLORS.surfaceRaised,
    overflow: "hidden",
  },
  fill: {
    height: 4,
    width: "100%",
    backgroundColor: COLORS.primary,
    transformOrigin: "left",
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 4,
    backgroundColor: COLORS.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
});
