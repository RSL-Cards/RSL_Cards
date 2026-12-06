import { SafeAreaView } from "react-native-safe-area-context";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, ScrollView, View, Text, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useOnboardingStore } from "../../../src/stores/onboardingStore";

import { COLORS, ICON_SIZE, MOTION, RADIUS, TYPE } from "../../../src/constants/theme";
import { Button } from "../../../src/components/ui/Button";
import { Tappable } from "../../../src/components/ui/Tappable";
import { FadeInView } from "../../../src/components/ui/FadeInView";
import { useReducedMotion } from "../../../src/lib/useReducedMotion";

// Ionicons has no hockey or MMA glyphs, so sports are text-only chips.
const SPORTS = ["Football", "Basketball", "Baseball", "Hockey", "Soccer", "MMA", "Other"];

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

/** Selectable pill: neutral surface, or blue tint + blue border + check when picked. */
function SelectChip({
  label,
  icon,
  selected,
  onPress,
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Tappable
      style={[chipStyles.chip, selected && chipStyles.chipSelected]}
      onPress={onPress}
      pressScale={0.96}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
    >
      {icon ? (
        <Ionicons name={icon} size={ICON_SIZE.sm} color={selected ? COLORS.primaryText : COLORS.textSecondary} />
      ) : null}
      <Text style={[chipStyles.label, selected && chipStyles.labelSelected]}>{label}</Text>
      {selected ? <Ionicons name="checkmark" size={ICON_SIZE.sm} color={COLORS.primaryText} /> : null}
    </Tappable>
  );
}

const chipStyles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipSelected: {
    backgroundColor: "rgba(37,99,235,0.16)",
    borderColor: COLORS.primary,
  },
  label: { ...TYPE.subhead, fontWeight: "600", color: COLORS.textSecondary },
  labelSelected: { color: COLORS.text },
});

export default function SportsScreen() {
  const router = useRouter();
  const setSports = useOnboardingStore((s) => s.setSports);
  const [selected, setSelected] = useState<string[]>([]);

  const toggle = (sport: string) => {
    setSelected((prev) =>
      prev.includes(sport) ? prev.filter((s) => s !== sport) : [...prev, sport],
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StepProgress step={1} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title} accessibilityRole="header">What do you sell?</Text>
        <Text style={styles.subtitle}>
          We'll personalize your card database
        </Text>

        <View style={styles.chipsGrid}>
          {SPORTS.map((sport, i) => (
            <FadeInView key={sport} index={i}>
              <SelectChip
                label={sport}
                selected={selected.includes(sport)}
                onPress={() => toggle(sport)}
              />
            </FadeInView>
          ))}
        </View>
      </ScrollView>

      <View style={styles.bottomSection}>
        <Button
          label="Continue"
          icon="arrow-forward"
          iconPosition="right"
          variant="primary"
          disabled={selected.length === 0}
          onPress={() => {
            setSports(selected);
            router.push("/(auth)/onboarding/sell-methods");
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 24 },
  title: { ...TYPE.title2, color: COLORS.text },
  subtitle: { ...TYPE.subhead, color: COLORS.textSecondary, marginTop: 6 },
  chipsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 28 },
  bottomSection: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 },
});
