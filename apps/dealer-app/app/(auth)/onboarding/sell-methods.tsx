import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { useOnboardingStore } from "../../../src/stores/onboardingStore";
import { Button } from "../../../src/components/ui/Button";
import { FadeInView } from "../../../src/components/ui/FadeInView";
import { SectionLabel } from "../../../src/components/ui/SectionLabel";
import { FooterStatus, OnboardingShell } from "../../../src/components/onboarding/OnboardingShell";
import { IconName, SelectRow } from "../../../src/components/onboarding/Selectables";

// `value` is what the server stores; keep these strings unchanged.
type Channel = { value: string; icon: IconName; description: string };

const GROUPS: { title: string; channels: Channel[] }[] = [
  {
    title: "In person",
    channels: [{ value: "Card Shows", icon: "business-outline", description: "Tables, booths and local shows" }],
  },
  {
    title: "Online",
    channels: [
      { value: "eBay", icon: "cart-outline", description: "Auctions and Buy It Now" },
      { value: "Whatnot", icon: "tv-outline", description: "Live shows and breaks" },
      { value: "Facebook", icon: "logo-facebook", description: "Groups and Marketplace" },
      { value: "Mercari", icon: "bag-handle-outline", description: "Fixed-price listings" },
      { value: "COMC", icon: "cube-outline", description: "Consignment" },
      { value: "TCGPlayer", icon: "game-controller-outline", description: "Trading card games" },
      { value: "Shopify", icon: "storefront-outline", description: "Your own store" },
    ],
  },
];

const ORDER = GROUPS.flatMap((g) => g.channels.map((c) => c.value));

export default function SellMethodsScreen() {
  const router = useRouter();
  const saved = useOnboardingStore((s) => s.sellChannels);
  const setSellChannels = useOnboardingStore((s) => s.setSellChannels);
  const [selected, setSelected] = useState<string[]>(saved);

  const toggle = (m: string) =>
    setSelected((prev) => (prev.includes(m) ? prev.filter((s) => s !== m) : [...prev, m]));

  const status =
    selected.length === 0
      ? "Pick at least one to continue"
      : `Selling on ${selected.length} ${selected.length === 1 ? "channel" : "channels"}`;

  let n = 0;
  return (
    <OnboardingShell
      step={2}
      title="Where do you sell?"
      subtitle="Pick every place you move cards. You can change this later in Settings."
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
              setSellChannels(ORDER.filter((v) => selected.includes(v)));
              router.push("/(auth)/onboarding/payment-setup");
            }}
          />
        </>
      }
    >
      {GROUPS.map((g, gi) => (
        <View key={g.title} style={[styles.group, gi === 0 && styles.firstGroup]}>
          <FadeInView index={n} delay={80}>
            <SectionLabel>{g.title}</SectionLabel>
          </FadeInView>
          <View style={styles.list}>
            {g.channels.map((c, i) => (
              <FadeInView key={c.value} index={++n} delay={80} offset={10}>
                <SelectRow
                  label={c.value}
                  description={c.description}
                  icon={c.icon}
                  selected={selected.includes(c.value)}
                  onPress={() => toggle(c.value)}
                  first={i === 0}
                  last={i === g.channels.length - 1}
                />
              </FadeInView>
            ))}
          </View>
        </View>
      ))}
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  group: {
    marginBottom: 4,
  },
  // SectionLabel brings its own top margin; the shell already spaces the first one.
  firstGroup: {
    marginTop: -24,
  },
  list: {
    borderRadius: 16,
    overflow: "hidden",
  },
});
