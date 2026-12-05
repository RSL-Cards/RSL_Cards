import { SafeAreaView } from "react-native-safe-area-context";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useOnboardingStore } from "../../../src/stores/onboardingStore";
import { useCompleteOnboarding } from "../../../src/hooks/useAuth";

import { COLORS, ICON_SIZE, MOTION, RADIUS, TYPE } from "../../../src/constants/theme";
import { Button } from "../../../src/components/ui/Button";
import { Tappable } from "../../../src/components/ui/Tappable";
import { FadeInView } from "../../../src/components/ui/FadeInView";
import { useReducedMotion } from "../../../src/lib/useReducedMotion";

// Letter badges keep each payment app's own brand color.
const PAYMENT_PLATFORMS = [
  {
    key: "venmo",
    label: "Venmo",
    icon: "V",
    iconBg: "#5C27D9",
    placeholder: "@handle",
  },
  {
    key: "cashapp",
    label: "Cash App",
    icon: "$",
    iconBg: COLORS.success,
    placeholder: "$cashtag",
  },
  {
    key: "zelle",
    label: "Zelle",
    icon: "Z",
    iconBg: "#6E00FF",
    placeholder: "Phone or email",
  },
  {
    key: "paypal",
    label: "PayPal",
    icon: "P",
    iconBg: "#003087",
    placeholder: "Email",
  },
];

const TOTAL_STEPS = 4;

/** Thin brand-red progress bar that grows from the previous step to this one. */
function StepProgress({ step }: { step: number }) {
  const reduced = useReducedMotion();
  const from = (step - 1) / TOTAL_STEPS;
  const to = step / TOTAL_STEPS;
  const progress = useRef(new Animated.Value(from)).current;

  useEffect(() => {
    if (reduced) {
      progress.setValue(to);
      return;
    }
    Animated.timing(progress, {
      toValue: to,
      duration: MOTION.slow,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [reduced]);

  return (
    <View style={progressStyles.wrap}>
      <View
        style={progressStyles.track}
        accessibilityRole="progressbar"
        accessibilityLabel={`Step ${step} of ${TOTAL_STEPS}`}
        accessibilityValue={{ min: 0, max: TOTAL_STEPS, now: step }}
      >
        <Animated.View
          style={[
            progressStyles.fill,
            { width: progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) },
          ]}
        />
      </View>
      <Text style={progressStyles.stepText}>
        Step {step} of {TOTAL_STEPS}
      </Text>
    </View>
  );
}

const progressStyles = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingTop: 12 },
  track: { height: 4, borderRadius: RADIUS.full, backgroundColor: COLORS.surfaceRaised, overflow: "hidden" },
  fill: { height: 4, borderRadius: RADIUS.full, backgroundColor: COLORS.brand },
  stepText: { ...TYPE.caption, color: COLORS.textMuted, marginTop: 12 },
});

function PaymentRow({
  platform,
  value,
  onChangeText,
}: {
  platform: (typeof PAYMENT_PLATFORMS)[number];
  value: string;
  onChangeText: (v: string) => void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.paymentCard}>
      <View style={[styles.iconCircle, { backgroundColor: platform.iconBg }]}>
        <Text style={styles.iconText}>{platform.icon}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.platformLabel}>{platform.label}</Text>
        <TextInput
          style={[styles.platformInput, focused && styles.platformInputFocused]}
          placeholder={platform.placeholder}
          placeholderTextColor={COLORS.textMuted}
          selectionColor={COLORS.primaryText}
          accessibilityLabel={`${platform.label} handle`}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoCapitalize="none"
        />
      </View>
    </View>
  );
}

export default function PaymentSetupScreen() {
  const sports = useOnboardingStore((s) => s.sports);
  const sellChannels = useOnboardingStore((s) => s.sellChannels);
  const [handles, setHandles] = useState<Record<string, string>>({});

  const { mutate: submit, isPending, error } = useCompleteOnboarding();

  const handleContinue = () => {
    const paymentMethods = PAYMENT_PLATFORMS.filter((p) =>
      handles[p.key]?.trim(),
    ).map((p) => ({ type: p.key as any, handle: handles[p.key].trim() }));
    submit({ sports, sellChannels, paymentMethods });
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <StepProgress step={3} />

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title} accessibilityRole="header">Set up payments</Text>
          <Text style={styles.subtitle}>
            Add your handles to show a payment QR code during sales. All optional.
          </Text>

          <View style={styles.cardsContainer}>
            {PAYMENT_PLATFORMS.map((p, i) => (
              <FadeInView key={p.key} index={i}>
                <PaymentRow
                  platform={p}
                  value={handles[p.key] || ""}
                  onChangeText={(v) =>
                    setHandles((prev) => ({ ...prev, [p.key]: v }))
                  }
                />
              </FadeInView>
            ))}
          </View>
        </ScrollView>

        <View style={styles.bottomSection}>
          {error ? (
            <View style={styles.errorRow} accessibilityLiveRegion="polite">
              <Ionicons name="alert-circle" size={ICON_SIZE.sm} color={COLORS.dangerText} />
              <Text style={styles.errorText}>
                {(error as any)?.response?.data?.message ||
                  "Couldn't save your setup. Check your connection and try again."}
              </Text>
            </View>
          ) : null}
          <Button
            label="Continue"
            icon="arrow-forward"
            iconPosition="right"
            variant="primary"
            onPress={handleContinue}
            loading={isPending}
          />
          <Tappable onPress={handleContinue} style={styles.skipBtn}>
            <Text style={styles.skipText}>Skip for now</Text>
          </Tappable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 24 },
  title: { ...TYPE.title2, color: COLORS.text },
  subtitle: { ...TYPE.subhead, color: COLORS.textSecondary, marginTop: 6 },
  cardsContainer: { marginTop: 28, gap: 12 },
  paymentCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  iconText: { color: COLORS.white, fontWeight: "700", fontSize: 17 },
  platformLabel: {
    ...TYPE.headline,
    fontSize: 15,
    color: COLORS.text,
    marginBottom: 8,
  },
  platformInput: {
    backgroundColor: COLORS.surfaceRaised,
    borderRadius: RADIUS.md,
    height: 48,
    paddingHorizontal: 12,
    paddingVertical: 0,
    color: COLORS.text,
    fontSize: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  platformInputFocused: { borderColor: COLORS.textSecondary },
  bottomSection: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  skipBtn: { alignSelf: "center", minHeight: 44, justifyContent: "center", paddingHorizontal: 16, marginTop: 4 },
  skipText: { ...TYPE.subhead, fontWeight: "600", color: COLORS.textSecondary },
  errorRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginBottom: 12,
  },
  errorText: {
    ...TYPE.footnote,
    color: COLORS.dangerText,
    flex: 1,
  },
});
