import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Dimensions,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useDealTabStore } from "../../src/stores/dealTabStore";
import { Tappable } from "../../src/components/ui/Tappable";
import { Button } from "../../src/components/ui/Button";
import { SectionLabel } from "../../src/components/ui/SectionLabel";
import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../../src/constants/theme";
import { formatMoney, formatMoneyShort } from "../../src/utils/format";
import { BuyFooter, BuyStepHeader } from "./_layout";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const PCT_OFFERS = [50, 60, 70, 80, 90, 100];

function buildQuickPrices(avg: number): number[] {
  if (!avg || avg <= 0)
    return [5, 10, 25, 50, 75, 100, 150, 200, 250, 300, 500, 1000];
  const pcts = [0.4, 0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1.0, 1.05, 1.1];
  return [...new Set(pcts.map((p) => Math.round(avg * p)))];
}

function DealRatingBadge({ pct }: { pct: number }) {
  let icon: keyof typeof Ionicons.glyphMap = "alert-circle-outline";
  let label = "Overpaying";
  let color = COLORS.warning;
  if (pct <= 60) {
    icon = "flame-outline";
    label = "Great deal";
    color = COLORS.success;
  } else if (pct <= 75) {
    icon = "checkmark-circle-outline";
    label = "Good deal";
    color = COLORS.success;
  } else if (pct <= 90) {
    icon = "swap-horizontal-outline";
    label = "Fair price";
    color = COLORS.textSecondary;
  }
  return (
    <View
      style={[styles.ratingBadge, { backgroundColor: `${color}1F`, borderColor: `${color}59` }]}
      accessibilityLabel={`${label}, ${pct}% of comp`}
    >
      <Ionicons name={icon} size={ICON_SIZE.sm} color={color} />
      <Text style={[styles.ratingText, { color }]}>{label}</Text>
    </View>
  );
}

export default function BuyPriceScreen() {
  const router = useRouter();
  const tabs = useDealTabStore((s) => s.tabs);
  const updateTab = useDealTabStore((s) => s.updateTab);
  const activeTab = tabs[tabs.length - 1];

  // Preserve the entered purchase price if returning to this screen
  const [priceInput, setPriceInput] = useState<string>(
    activeTab?.price ? activeTab.price.toString() : ""
  );

  const avgComp = activeTab?.avgComp ?? 0;

  const [targetPriceInput, setTargetPriceInput] = useState<string>(
    activeTab?.targetPrice ? activeTab.targetPrice.toString() : (avgComp > 0 ? Math.round(avgComp).toString() : "")
  );

  // Parse as float to support decimal pricing
  const selectedPrice = priceInput ? parseFloat(priceInput) || null : null;
  const QUICK_PRICES = buildQuickPrices(avgComp);

  const pctOfComp = selectedPrice && avgComp > 0
    ? Math.round((selectedPrice / avgComp) * 100)
    : null;

  const isValid = selectedPrice != null && selectedPrice > 0 && !isNaN(selectedPrice);

  const handleConfirm = () => {
    if (activeTab?.id && selectedPrice && isValid) {
      updateTab(activeTab.id, { 
        price: selectedPrice,
        targetPrice: targetPriceInput ? parseFloat(targetPriceInput) || undefined : undefined
      });
      router.push("/buy/payment");
    }
  };

  const sanitize = (text: string, apply: (v: string) => void) => {
    // Allow digits and at most one decimal point, two decimal places
    const cleaned = text.replace(/[^0-9.]/g, "");
    const parts = cleaned.split(".");
    if (parts.length > 2) return;
    if (parts[1] && parts[1].length > 2) return;
    apply(cleaned);
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <BuyStepHeader title="Set price" step={3} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 32, paddingTop: 20 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Comp reference */}
          <View style={{ alignItems: "center", marginBottom: 12 }}>
            <View style={styles.compPill}>
              <Ionicons name="stats-chart-outline" size={ICON_SIZE.sm} color={COLORS.textMuted} />
              <Text style={styles.compPillText}>
                Avg comp{" "}
                <Text style={styles.compPillValue}>{avgComp > 0 ? formatMoney(avgComp) : "—"}</Text>
              </Text>
            </View>
          </View>

          {/* Purchase price input */}
          <View style={{ alignItems: "center", marginBottom: 8, paddingHorizontal: 20 }}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Text style={[styles.priceDisplay, styles.priceCurrency, priceInput ? null : { color: COLORS.textMuted }]}>
                $
              </Text>
              <TextInput
                style={[styles.priceDisplay, { minWidth: 100 }]}
                placeholder="0.00"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="numeric" // supports decimals
                returnKeyType="done"
                onSubmitEditing={handleConfirm}
                value={priceInput}
                onChangeText={(text) => sanitize(text, setPriceInput)}
                maxLength={9}
                autoFocus
                selectionColor={COLORS.primaryText}
                accessibilityLabel="Purchase price in dollars"
              />
            </View>

            {isValid && (
              <Text style={styles.currencyPreview}>
                {formatMoney(selectedPrice)}
                {pctOfComp != null ? ` · ${pctOfComp}% of comp` : ""}
              </Text>
            )}

            {pctOfComp != null && (
              <View style={{ marginTop: 12 }}>
                <DealRatingBadge pct={pctOfComp} />
              </View>
            )}
          </View>

          {/* Quick price grid */}
          <View style={{ paddingHorizontal: 20 }}>
            <SectionLabel>Quick select</SectionLabel>
          </View>
          <View style={styles.priceGrid}>
            {QUICK_PRICES.map((p) => {
              const isSelected = selectedPrice === p;
              return (
                <Tappable
                  key={p}
                  style={[
                    styles.priceChip,
                    isSelected && styles.chipSelected,
                    { width: (SCREEN_WIDTH - 56) / 3 },
                  ]}
                  onPress={() => setPriceInput(isSelected ? "" : p.toString())}
                  pressScale={0.95}
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={formatMoneyShort(p)}
                >
                  <Text style={[styles.priceChipText, isSelected && styles.chipTextSelected]}>
                    {formatMoneyShort(p)}
                  </Text>
                </Tappable>
              );
            })}
          </View>

          {/* % of comp (only meaningful when there is a comp) */}
          {avgComp > 0 && (
            <>
              <View style={{ paddingHorizontal: 20 }}>
                <SectionLabel>Percent of comp</SectionLabel>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
                keyboardShouldPersistTaps="handled"
              >
                {PCT_OFFERS.map((pct) => {
                  const price = Math.round((pct / 100) * avgComp);
                  const isSelected = selectedPrice === price;
                  return (
                    <Tappable
                      key={pct}
                      style={[styles.pctChip, isSelected && styles.chipSelected]}
                      onPress={() => setPriceInput(isSelected ? "" : price.toString())}
                      pressScale={0.95}
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`${pct}% of comp, ${formatMoneyShort(price)}`}
                    >
                      <Text style={[styles.pctLabel, isSelected && styles.chipTextSelected]}>{pct}%</Text>
                      <Text style={[styles.pctPrice, isSelected && styles.chipTextSelected]}>
                        {formatMoneyShort(price)}
                      </Text>
                    </Tappable>
                  );
                })}
              </ScrollView>
            </>
          )}

          {/* Target selling price */}
          <View style={{ paddingHorizontal: 20 }}>
            <SectionLabel>Target selling price</SectionLabel>
            <View style={styles.targetRow}>
              <Text style={styles.targetCurrency}>$</Text>
              <TextInput
                style={styles.targetInput}
                placeholder="Optional"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="numeric"
                returnKeyType="done"
                value={targetPriceInput}
                onChangeText={(text) => sanitize(text, setTargetPriceInput)}
                maxLength={9}
                selectionColor={COLORS.primaryText}
                accessibilityLabel="Target selling price in dollars, optional"
              />
              {avgComp > 0 && (
                <Tappable
                  onPress={() => setTargetPriceInput(Math.round(avgComp).toString())}
                  style={styles.useCompBtn}
                  pressScale={0.94}
                  accessibilityLabel="Use comp as target price"
                >
                  <Text style={styles.useCompText}>Use comp</Text>
                </Tappable>
              )}
            </View>
          </View>
        </ScrollView>

        <BuyFooter>
          <Button
            label={isValid ? `Continue with ${formatMoney(selectedPrice)}` : "Continue"}
            variant="buy"
            disabled={!isValid}
            onPress={handleConfirm}
          />
        </BuyFooter>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  compPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.full,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  compPillText: { ...TYPE.footnote, color: COLORS.textSecondary },
  compPillValue: { ...TYPE.tabular, fontWeight: "600", color: COLORS.text },
  priceDisplay: {
    color: COLORS.text,
    fontSize: 48,
    fontWeight: "700",
    letterSpacing: -0.5,
    ...TYPE.tabular,
  },
  priceCurrency: { marginRight: 4, color: COLORS.textSecondary },
  currencyPreview: {
    ...TYPE.subhead,
    ...TYPE.tabular,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  priceGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 20,
  },
  priceChip: {
    height: 48,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipTextSelected: { color: COLORS.white },
  priceChipText: { ...TYPE.headline, ...TYPE.tabular, color: COLORS.text },
  pctChip: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 72,
    minHeight: 52,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pctLabel: { ...TYPE.caption, color: COLORS.textMuted, marginBottom: 2 },
  pctPrice: { ...TYPE.subhead, ...TYPE.tabular, fontWeight: "600", color: COLORS.text },
  targetRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingLeft: 14,
    paddingRight: 6,
    height: 48,
  },
  targetCurrency: { ...TYPE.body, color: COLORS.textMuted, marginRight: 6 },
  targetInput: { ...TYPE.body, ...TYPE.tabular, flex: 1, height: 48, color: COLORS.text },
  useCompBtn: {
    backgroundColor: COLORS.surfaceRaised,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    height: 36,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  useCompText: { ...TYPE.footnote, fontWeight: "600", color: COLORS.primaryText },
  ratingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  ratingText: { ...TYPE.footnote, fontWeight: "600" },
});
