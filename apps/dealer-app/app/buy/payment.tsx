import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Dimensions } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useDealTabStore } from "../../src/stores/dealTabStore";

import { PAYMENT_METHODS, TRANSACTION_CHANNELS } from "../../src/constants/transactionOptions";
import { useLastPayment } from "../../src/lib/lastPayment";
import { Tappable } from "../../src/components/ui/Tappable";
import { Button } from "../../src/components/ui/Button";
import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../../src/constants/theme";
import { BuyFooter, BuyStepHeader } from "./_layout";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const GRID_GAP = 8;
const TILE_WIDTH = Math.floor((SCREEN_WIDTH - 40 - GRID_GAP * 2) / 3);

function OptionTile({
  label,
  icon,
  color,
  selected,
  lastUsed,
  onPress,
}: {
  label: string;
  icon: string;
  color: string;
  selected: boolean;
  lastUsed?: boolean;
  onPress: () => void;
}) {
  return (
    <Tappable
      style={[styles.tile, selected && styles.tileSelected]}
      onPress={onPress}
      pressScale={0.96}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={lastUsed ? `${label}, last used` : label}
    >
      {lastUsed && (
        <View style={styles.lastUsedBadge}>
          <Text style={styles.lastUsedText}>Last used</Text>
        </View>
      )}
      {selected && (
        <Ionicons
          name="checkmark-circle"
          size={ICON_SIZE.md}
          color={COLORS.primaryText}
          style={styles.tileCheck}
        />
      )}
      <Ionicons name={icon as any} size={ICON_SIZE.lg} color={color} />
      <Text style={[styles.tileLabel, selected && { color: COLORS.text }]} numberOfLines={2}>
        {label}
      </Text>
    </Tappable>
  );
}
export default function BuyPaymentScreen() {
  const router = useRouter();
  const tabs = useDealTabStore((s) => s.tabs);
  const updateTab = useDealTabStore((s) => s.updateTab);
  const activeTab = tabs[tabs.length - 1];
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedChannel, setSelectedChannel] = useState<string | null>(null);
  const lastPayment = useLastPayment("buy");

  const canContinue = !!selected && !!selectedChannel;

  return (
    <SafeAreaView style={styles.container}>
      <BuyStepHeader title="Payment" step={4} />

      <ScrollView
        style={styles.content}
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title} accessibilityRole="header">
          How did you pay?
        </Text>
        <View style={styles.grid} accessibilityRole="radiogroup">
          {PAYMENT_METHODS.map((m) => (
            <OptionTile
              key={m.key}
              label={m.label}
              icon={m.icon}
              color={m.color}
              lastUsed={m.key === lastPayment}
              selected={selected === m.key}
              onPress={() => setSelected(m.key)}
            />
          ))}
        </View>

        <Text style={[styles.title, { marginTop: 28 }]} accessibilityRole="header">
          Where did you buy it?
        </Text>
        <View style={styles.grid} accessibilityRole="radiogroup">
          {TRANSACTION_CHANNELS.map((c) => (
            <OptionTile
              key={c.key}
              label={c.label}
              icon={c.icon}
              color={c.color}
              selected={selectedChannel === c.key}
              onPress={() => setSelectedChannel(c.key)}
            />
          ))}
        </View>
      </ScrollView>

      <BuyFooter>
        <Button
          label="Continue"
          variant="buy"
          disabled={!canContinue}
          onPress={() => {
            if (activeTab?.id && selected && selectedChannel)
              updateTab(activeTab.id, {
                paymentMethod: selected,
                channel: selectedChannel,
              });
            router.push("/buy/confirm");
          }}
        />
      </BuyFooter>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { flex: 1, paddingHorizontal: 20, paddingTop: 20 },
  title: { ...TYPE.title3, color: COLORS.text, marginBottom: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GRID_GAP },
  tile: {
    width: TILE_WIDTH,
    minHeight: 92,
    paddingHorizontal: 8,
    paddingTop: 20,
    paddingBottom: 12,
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tileSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surfaceRaised,
  },
  tileCheck: { position: "absolute", top: 6, right: 6 },
  lastUsedBadge: {
    position: "absolute",
    top: 6,
    left: 6,
    borderRadius: RADIUS.xs,
    paddingHorizontal: 4,
  },
  lastUsedText: { ...TYPE.caption, color: COLORS.success },
  tileLabel: {
    ...TYPE.footnote,
    fontWeight: "600",
    color: COLORS.textSecondary,
    textAlign: "center",
  },
});
