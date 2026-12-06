import React, { useState } from "react";
import { View, ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { batchService } from "../../src/services/cardService";
import { Button } from "../../src/components/ui/Button";
import { CardThumb } from "../../src/components/ui/CardThumb";
import { GradeBadge } from "../../src/components/ui/GradeBadge";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { FadeInView } from "../../src/components/ui/FadeInView";
import { SkeletonRow } from "../../src/components/ui/Skeleton";
import { COLORS, RADIUS, TYPE } from "../../src/constants/theme";
import { formatMoney } from "../../src/utils/format";
import { BuyFooter, BuyStepHeader, batchCardPhoto, batchGradeLabel } from "./_layout";

interface CardPricing {
  condition: string;
  paidPrice: string;
  askPrice: string;
}

export default function MultiPriceScreen() {
  const router = useRouter();
  const { batchId, selectedIds } = useLocalSearchParams<{ batchId: string; selectedIds: string }>();
  const idArray = (selectedIds || "").split(",").filter(Boolean);

  const { data: job, isLoading } = useQuery({
    queryKey: ["batch_jobs", batchId],
    queryFn: () => batchService.getJob(batchId as string),
    enabled: !!batchId,
  });

  const cards = (job?.resultsJson || []).filter((c: any) => idArray.includes(c.id));

  const [pricing, setPricing] = useState<Record<string, CardPricing>>({});

  const updatePricing = (id: string, field: keyof CardPricing, value: string) => {
    setPricing((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || { condition: "Mint", paidPrice: "", askPrice: "" }),
        [field]: value
      }
    }));
  };

  const handleNext = () => {
    // In a full implementation, we'd add these to the cart or save them in the store.
    // For now, let's navigate to multi-confirm and pass the pricing via store or params.
    // Since params can't easily hold complex objects, we stringify it.
    router.push({
      pathname: "/buy/multi-confirm",
      params: { 
        batchId, 
        selectedIds,
        pricingData: JSON.stringify(pricing)
      }
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <BuyStepHeader title="Set prices" step={2} total={3} />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {isLoading ? (
          <View accessibilityLabel="Loading cards">
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonRow key={i} />
            ))}
          </View>
        ) : cards.length === 0 ? (
          <EmptyState
            icon="albums-outline"
            title="No cards to price"
            message="Go back and select the cards you want to add."
          />
        ) : (
          <Text style={styles.intro}>
            Enter condition and prices for {cards.length} selected card{cards.length === 1 ? "" : "s"}.
          </Text>
        )}

        {cards.map((card: any, index: number) => {
          const cardPricing = pricing[card.id] || { condition: "Mint", paidPrice: "", askPrice: "" };
          const name = card.player_name || "Unknown player";
          const meta = [[card.year, card.set_name].filter(Boolean).join(" "), card.variation || "Base"]
            .filter(Boolean)
            .join(" · ");

          return (
            <FadeInView key={card.id} index={index} style={styles.cardRow}>
              <View style={styles.cardHeader}>
                <CardThumb uri={batchCardPhoto(card)} width={44} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardName} numberOfLines={1}>{name}</Text>
                  <Text style={styles.cardMeta} numberOfLines={1}>{meta}</Text>
                  <View style={{ marginTop: 6 }}>
                    <GradeBadge grade={batchGradeLabel(card)} />
                  </View>
                </View>
              </View>

              <View style={styles.statsRow}>
                <View>
                  <Text style={styles.statLabel}>Avg sold</Text>
                  <Text style={styles.statValue}>{formatMoney(card.comps?.snapshots?.[0]?.avgSoldPrice || "0.00")}</Text>
                </View>
                <View>
                  <Text style={styles.statLabel}>Lowest active</Text>
                  <Text style={styles.statValue}>{formatMoney(card.comps?.snapshots?.[0]?.lowestActive || "0.00")}</Text>
                </View>
              </View>

              <Text style={styles.inputLabel}>Condition</Text>
              <TextInput
                style={styles.input}
                value={cardPricing.condition}
                onChangeText={(t) => updatePricing(card.id, "condition", t)}
                placeholder="e.g. Mint"
                placeholderTextColor={COLORS.textMuted}
                selectionColor={COLORS.primaryText}
                accessibilityLabel={`Condition for ${name}`}
              />

              <View style={styles.inputRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>You paid</Text>
                  <View style={styles.moneyInput}>
                    <Text style={styles.currency}>$</Text>
                    <TextInput
                      style={styles.moneyField}
                      value={cardPricing.paidPrice}
                      onChangeText={(t) => updatePricing(card.id, "paidPrice", t)}
                      keyboardType="numeric"
                      placeholder="0.00"
                      placeholderTextColor={COLORS.textMuted}
                      selectionColor={COLORS.primaryText}
                      accessibilityLabel={`Price you paid for ${name}, in dollars`}
                    />
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Target sale price</Text>
                  <View style={styles.moneyInput}>
                    <Text style={styles.currency}>$</Text>
                    <TextInput
                      style={styles.moneyField}
                      value={cardPricing.askPrice}
                      onChangeText={(t) => updatePricing(card.id, "askPrice", t)}
                      keyboardType="numeric"
                      placeholder="0.00"
                      placeholderTextColor={COLORS.textMuted}
                      selectionColor={COLORS.primaryText}
                      accessibilityLabel={`Target sale price for ${name}, in dollars`}
                    />
                  </View>
                </View>
              </View>
            </FadeInView>
          );
        })}
      </ScrollView>

      <BuyFooter>
        <Button label="Review and confirm" variant="buy" onPress={handleNext} />
      </BuyFooter>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  intro: { ...TYPE.subhead, color: COLORS.textSecondary, marginBottom: 16 },
  cardRow: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: RADIUS.lg,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardName: { ...TYPE.headline, color: COLORS.text },
  cardMeta: { ...TYPE.footnote, color: COLORS.textSecondary, marginTop: 2 },
  statsRow: { flexDirection: "row", gap: 24, marginTop: 12 },
  statLabel: { ...TYPE.caption, color: COLORS.textMuted },
  statValue: { ...TYPE.subhead, ...TYPE.tabular, fontWeight: "600", color: COLORS.text, marginTop: 2 },
  inputRow: { flexDirection: "row", gap: 12 },
  inputLabel: { ...TYPE.footnote, fontWeight: "600", color: COLORS.textSecondary, marginTop: 12, marginBottom: 6 },
  input: {
    ...TYPE.body,
    height: 48,
    backgroundColor: COLORS.background,
    color: COLORS.text,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  moneyInput: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  currency: { ...TYPE.body, color: COLORS.textMuted, marginRight: 4 },
  moneyField: { ...TYPE.body, ...TYPE.tabular, flex: 1, height: 48, color: COLORS.text },
});
