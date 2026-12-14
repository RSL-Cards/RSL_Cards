import { useEffect, useRef } from "react";
import { Animated, Easing, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { COLORS, ICON_SIZE, MOTION, RADIUS, TYPE } from "../../../src/constants/theme";
import { Button } from "../../../src/components/ui/Button";
import { FadeInView } from "../../../src/components/ui/FadeInView";
import { SectionLabel } from "../../../src/components/ui/SectionLabel";
import { IconName } from "../../../src/components/onboarding/Selectables";
import { useAuthStore } from "../../../src/stores/authStore";
import { haptics } from "../../../src/lib/haptics";
import { track } from "../../../src/lib/analytics";
import { useReducedMotion } from "../../../src/lib/useReducedMotion";
import { notificationService } from "../../../src/services/notificationService";

/** "Basketball, Baseball +2" */
function shortList(items: string[], max = 2) {
  if (items.length === 0) return "";
  const head = items.slice(0, max).join(", ");
  return items.length > max ? `${head} +${items.length - max}` : head;
}

/** Green check that springs in, with one ring rippling out behind it. */
function SuccessMark() {
  const reduced = useReducedMotion();
  const pop = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const ripple = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    haptics.success();
    if (reduced) return;
    Animated.sequence([
      Animated.delay(120),
      Animated.parallel([
        Animated.spring(pop, { toValue: 1, damping: 11, stiffness: 180, mass: 0.8, useNativeDriver: true }),
        Animated.timing(ripple, {
          toValue: 1,
          duration: 900,
          delay: 120,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [reduced]);

  return (
    <View style={styles.markWrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {!reduced ? (
        <Animated.View
          style={[
            styles.ripple,
            {
              opacity: ripple.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.6, 0] }),
              transform: [{ scale: ripple.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.9] }) }],
            },
          ]}
        />
      ) : null}
      <Animated.View
        style={[
          styles.mark,
          {
            opacity: pop.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
            transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }],
          },
        ]}
      >
        <Ionicons name="checkmark" size={44} color={COLORS.white} />
      </Animated.View>
    </View>
  );
}

function SetupRow({ icon, label, value, muted }: { icon: IconName; label: string; value: string; muted?: boolean }) {
  return (
    <View style={styles.setupRow}>
      <View style={styles.setupIcon}>
        <Ionicons name={icon} size={ICON_SIZE.md} color={COLORS.textSecondary} />
      </View>
      <Text style={styles.setupLabel}>{label}</Text>
      <Text style={[styles.setupValue, muted && styles.setupValueMuted]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const STEPS: { icon: IconName; color: string; tint: string; title: string; body: string }[] = [
  {
    icon: "bag-add-outline",
    color: COLORS.primaryText,
    tint: "rgba(37,99,235,0.16)",
    title: "Tap Buy when you pay for a card",
    body: "Scan or search it, enter what you paid, and it's in your inventory.",
  },
  {
    icon: "cash-outline",
    color: COLORS.dangerText,
    tint: "rgba(232,0,28,0.14)",
    title: "Tap Sell when a card goes",
    body: "Your profit on the card is worked out the moment you log it.",
  },
  {
    icon: "bar-chart-outline",
    color: COLORS.success,
    tint: "rgba(34,197,94,0.14)",
    title: "Check Reports any time",
    body: "Profit by day, by show, or for the whole year.",
  },
];

export default function OnboardingFinishScreen() {
  const router = useRouter();
  const { payments } = useLocalSearchParams<{ payments?: string }>();
  const user = useAuthStore((s) => s.user);

  // Greet by first name only when it looks like one; display names default to
  // the email's local part ("jsmith42"), which reads oddly in a headline.
  const firstName = (user?.displayName ?? "").trim().split(/\s+/)[0];
  const looksLikeName = /^[A-Za-z][A-Za-z'-]{1,19}$/.test(firstName) && /\s/.test((user?.displayName ?? "").trim());
  const greeting = looksLikeName ? `You're all set, ${firstName}` : "You're all set";
  const paymentCount = Number(payments ?? 0) || 0;

  const start = () => {
    track("setup_completed");
    // End of onboarding: a natural moment to ask for notifications
    // (sales, price jumps, show reminders). Doesn't block navigation.
    notificationService.registerForPushNotificationsAsync({ prompt: true }).catch(() => {});
    router.replace("/(tabs)");
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SuccessMark />

        <FadeInView delay={260} offset={12} style={styles.hero}>
          <Text style={styles.title} accessibilityRole="header">
            {greeting}
          </Text>
          <Text style={styles.subtitle}>Your table is ready. Here's what we set up for you.</Text>
        </FadeInView>

        <FadeInView delay={380} offset={12}>
          <View style={styles.setupCard}>
            <SetupRow icon="albums-outline" label="Cards" value={shortList(user?.sports ?? []) || "Not set"} />
            <View style={styles.divider} />
            <SetupRow icon="storefront-outline" label="Selling on" value={shortList(user?.sellChannels ?? []) || "Not set"} />
            <View style={styles.divider} />
            <SetupRow
              icon="wallet-outline"
              label="Payments"
              value={paymentCount > 0 ? `${paymentCount} saved` : "Add in Settings"}
              muted={paymentCount === 0}
            />
          </View>
        </FadeInView>

        <FadeInView delay={480}>
          <SectionLabel>How a deal works</SectionLabel>
        </FadeInView>
        <View>
          {STEPS.map((s, i) => (
            <FadeInView key={s.title} index={i} delay={540} offset={10}>
              <View style={styles.step}>
                <View style={styles.stepRail}>
                  <View style={[styles.stepIcon, { backgroundColor: s.tint }]}>
                    <Ionicons name={s.icon} size={ICON_SIZE.md} color={s.color} />
                  </View>
                  {i < STEPS.length - 1 ? <View style={styles.stepLine} /> : null}
                </View>
                <View style={styles.stepCopy}>
                  <Text style={styles.stepTitle}>{s.title}</Text>
                  <Text style={styles.stepBody}>{s.body}</Text>
                </View>
              </View>
            </FadeInView>
          ))}
        </View>
      </ScrollView>

      <FadeInView delay={700} style={styles.footer}>
        <Button label="Go to my dashboard" variant="primary" size="lg" icon="arrow-forward" iconPosition="right" onPress={start} />
      </FadeInView>
    </SafeAreaView>
  );
}

const MARK = 88;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 36,
    paddingBottom: 24,
  },
  markWrap: {
    width: MARK,
    height: MARK,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
  },
  ripple: {
    position: "absolute",
    width: MARK,
    height: MARK,
    borderRadius: MARK / 2,
    borderWidth: 2,
    borderColor: COLORS.success,
  },
  mark: {
    width: MARK,
    height: MARK,
    borderRadius: MARK / 2,
    backgroundColor: COLORS.success,
    alignItems: "center",
    justifyContent: "center",
  },
  hero: {
    alignItems: "center",
    marginTop: 24,
    marginBottom: 28,
  },
  title: {
    ...TYPE.title1,
    color: COLORS.text,
    textAlign: "center",
  },
  subtitle: {
    ...TYPE.body,
    color: COLORS.textSecondary,
    textAlign: "center",
    marginTop: 8,
  },
  setupCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
  },
  setupRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
  },
  setupIcon: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  setupLabel: {
    ...TYPE.subhead,
    color: COLORS.textSecondary,
  },
  setupValue: {
    ...TYPE.subhead,
    fontWeight: "600",
    color: COLORS.text,
    flex: 1,
    textAlign: "right",
  },
  setupValueMuted: {
    color: COLORS.textMuted,
    fontWeight: "400",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.border,
    marginLeft: 44,
  },
  step: {
    flexDirection: "row",
    gap: 14,
  },
  stepRail: {
    alignItems: "center",
    width: 40,
  },
  stepIcon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  stepLine: {
    flex: 1,
    width: 2,
    borderRadius: 1,
    backgroundColor: COLORS.surfaceRaised,
    marginVertical: 6,
  },
  stepCopy: {
    flex: 1,
    paddingTop: 2,
    paddingBottom: 20,
  },
  stepTitle: {
    ...TYPE.headline,
    color: COLORS.text,
  },
  stepBody: {
    ...TYPE.subhead,
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
});
