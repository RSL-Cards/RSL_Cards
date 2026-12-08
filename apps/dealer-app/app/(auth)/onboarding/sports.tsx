import { useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useRouter } from "expo-router";

import { useOnboardingStore } from "../../../src/stores/onboardingStore";
import { COLORS, TYPE } from "../../../src/constants/theme";
import { Button } from "../../../src/components/ui/Button";
import { Tappable } from "../../../src/components/ui/Tappable";
import { FadeInView } from "../../../src/components/ui/FadeInView";
import { FooterStatus, OnboardingShell } from "../../../src/components/onboarding/OnboardingShell";
import { HockeyIcon, IconName, SelectTile } from "../../../src/components/onboarding/Selectables";
import { haptics } from "../../../src/lib/haptics";

// `value` is what the server stores; keep these strings unchanged.
const SPORTS: { value: string; icon?: IconName; hint?: string }[] = [
  { value: "Basketball", icon: "basketball-outline" },
  { value: "Baseball", icon: "baseball-outline" },
  { value: "Football", icon: "american-football-outline" },
  { value: "Hockey" },
  { value: "Soccer", icon: "football-outline" },
  { value: "MMA", icon: "body-outline" },
  { value: "Other", icon: "albums-outline", hint: "TCG, non-sport and more" },
];

const GAP = 12;

export default function SportsScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const saved = useOnboardingStore((s) => s.sports);
  const setSports = useOnboardingStore((s) => s.setSports);
  const [selected, setSelected] = useState<string[]>(saved);

  const tileW = (width - 40 - GAP) / 2;
  const allSelected = selected.length === SPORTS.length;

  const toggle = (sport: string) =>
    setSelected((prev) => (prev.includes(sport) ? prev.filter((s) => s !== sport) : [...prev, sport]));

  const toggleAll = () => {
    haptics.tap();
    setSelected(allSelected ? [] : SPORTS.map((s) => s.value));
  };

  const status =
    selected.length === 0
      ? "Pick at least one to continue"
      : `${selected.length} ${selected.length === 1 ? "category" : "categories"} selected`;

  return (
    <OnboardingShell
      step={1}
      allowBack={false}
      title="What do you sell?"
      subtitle="We'll set up your inventory around the cards you deal in."
      accessory={
        <Tappable onPress={toggleAll} haptic="none" style={styles.link} accessibilityLabel={allSelected ? "Clear all" : "Select all"}>
          <Text style={styles.linkText}>{allSelected ? "Clear" : "Select all"}</Text>
        </Tappable>
      }
      footer={
        <>
          <FooterStatus text={status} tone={selected.length ? "active" : "muted"} />
          <Button
            label="Continue"
            icon="arrow-forward"
            iconPosition="right"
            variant="primary"
            size="lg"
            disabled={selected.length === 0}
            onPress={() => {
              // Keep the on-screen order, not the tap order.
              setSports(SPORTS.map((s) => s.value).filter((v) => selected.includes(v)));
              router.push("/(auth)/onboarding/sell-methods");
            }}
          />
        </>
      }
    >
      <View style={styles.grid}>
        {SPORTS.map((s, i) => (
          <FadeInView key={s.value} index={i} delay={80} offset={14}>
            <SelectTile
              width={s.hint ? width - 40 : tileW}
              label={s.value}
              hint={s.hint}
              icon={s.icon}
              renderIcon={s.value === "Hockey" ? (c) => <HockeyIcon color={c} /> : undefined}
              selected={selected.includes(s.value)}
              onPress={() => toggle(s.value)}
            />
          </FadeInView>
        ))}
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GAP,
  },
  link: {
    minHeight: 44,
    marginTop: -12,
    justifyContent: "center",
  },
  linkText: {
    ...TYPE.headline,
    color: COLORS.primaryText,
  },
});
