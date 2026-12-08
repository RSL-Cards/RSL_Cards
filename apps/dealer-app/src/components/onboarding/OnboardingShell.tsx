import React, { useEffect, useRef } from "react";
import { Animated, Easing, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import { COLORS, MOTION, RADIUS, TYPE } from "../../constants/theme";
import { FadeInView } from "../ui/FadeInView";
import { IconButton } from "../ui/IconButton";
import { useReducedMotion } from "../../lib/useReducedMotion";

export const ONBOARDING_STEPS = ["Your cards", "Sales channels", "Payments", "All set"] as const;

/**
 * Four segments, one per step. Finished steps are solid; the current one
 * fills in when the screen opens, so moving forward feels like progress.
 */
function SegmentedProgress({ step }: { step: number }) {
  const reduced = useReducedMotion();
  const fill = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    if (reduced) {
      fill.setValue(1);
      return;
    }
    Animated.timing(fill, {
      toValue: 1,
      duration: 520,
      delay: 120,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [reduced]);

  return (
    <View
      style={styles.segments}
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${step} of ${ONBOARDING_STEPS.length}, ${ONBOARDING_STEPS[step - 1]}`}
      accessibilityValue={{ min: 0, max: ONBOARDING_STEPS.length, now: step }}
    >
      {ONBOARDING_STEPS.map((_, i) => {
        const n = i + 1;
        return (
          <View key={n} style={styles.segment}>
            {n < step ? <View style={styles.segmentFill} /> : null}
            {n === step ? (
              <Animated.View
                style={[
                  styles.segmentFill,
                  styles.segmentGrow,
                  { transform: [{ scaleX: fill }] },
                ]}
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

interface OnboardingShellProps {
  step: number;
  title: string;
  subtitle?: string;
  /** Shown to the right of the subtitle, e.g. a "Select all" link. */
  accessory?: React.ReactNode;
  children: React.ReactNode;
  /** Sticky area under the content: status line and the main button. */
  footer: React.ReactNode;
  /** Wrap in a keyboard-avoiding view (screens with text fields). */
  keyboard?: boolean;
  /** Show the back button when there is a screen to go back to. Default true. */
  allowBack?: boolean;
}

/**
 * The frame every onboarding step shares: back button and segmented progress
 * on top, a large title, scrolling content, and a sticky footer.
 */
export function OnboardingShell({
  step,
  title,
  subtitle,
  accessory,
  children,
  footer,
  keyboard = false,
  allowBack = true,
}: OnboardingShellProps) {
  const router = useRouter();
  const canGoBack = allowBack && router.canGoBack();

  const body = (
    <>
      <View style={styles.topBar}>
        <View style={styles.backSlot}>
          {canGoBack ? (
            <IconButton icon="chevron-back" label="Back" onPress={() => router.back()} />
          ) : null}
        </View>
        <SegmentedProgress step={step} />
        <Text style={styles.count} accessibilityElementsHidden importantForAccessibility="no">
          {step}/{ONBOARDING_STEPS.length}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <FadeInView offset={12}>
          <Text style={styles.overline}>{ONBOARDING_STEPS[step - 1]}</Text>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {subtitle || accessory ? (
            <View style={styles.subtitleRow}>
              {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : <View style={{ flex: 1 }} />}
              {accessory}
            </View>
          ) : null}
        </FadeInView>
        <View style={styles.children}>{children}</View>
      </ScrollView>

      <View style={styles.footer}>{footer}</View>
    </>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      {keyboard ? (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </SafeAreaView>
  );
}

/** One line above the footer button, e.g. "3 sports selected". */
export function FooterStatus({ text, tone = "muted" }: { text: string; tone?: "muted" | "active" }) {
  return (
    <Text
      style={[styles.status, tone === "active" && styles.statusActive]}
      accessibilityLiveRegion="polite"
      numberOfLines={1}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingTop: 4,
    gap: 4,
  },
  backSlot: {
    width: 44,
    height: 44,
  },
  segments: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 4,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceRaised,
    overflow: "hidden",
  },
  segmentFill: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.brand,
  },
  segmentGrow: {
    // scaleX grows from the left edge: shift the pivot by anchoring with a
    // full-width view and transformOrigin.
    transformOrigin: "left",
  },
  count: {
    ...TYPE.caption,
    ...TYPE.tabular,
    color: COLORS.textMuted,
    width: 44,
    textAlign: "center",
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
  },
  overline: {
    ...TYPE.overline,
    color: COLORS.dangerText,
  },
  title: {
    ...TYPE.title1,
    color: COLORS.text,
    marginTop: 6,
  },
  subtitleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginTop: 8,
  },
  subtitle: {
    ...TYPE.body,
    color: COLORS.textSecondary,
    flex: 1,
  },
  children: {
    marginTop: 24,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.background,
    gap: 10,
  },
  status: {
    ...TYPE.footnote,
    color: COLORS.textMuted,
    textAlign: "center",
  },
  statusActive: {
    color: COLORS.textSecondary,
  },
});
