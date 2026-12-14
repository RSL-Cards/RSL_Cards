import React, { useState } from "react";
import { View, ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { batchService, inventoryService, type AddInventoryItem } from "../../src/services/cardService";
import { Button } from "../../src/components/ui/Button";
import { CardThumb } from "../../src/components/ui/CardThumb";
import { GradeBadge } from "../../src/components/ui/GradeBadge";
import { SectionLabel } from "../../src/components/ui/SectionLabel";
import { FadeInView } from "../../src/components/ui/FadeInView";
import { COLORS, RADIUS, TYPE } from "../../src/constants/theme";
import { formatMoney } from "../../src/utils/format";
import { haptics } from "../../src/lib/haptics";
import { track } from "../../src/lib/analytics";
import Toast from "react-native-toast-message";
import { BuyFooter, BuyStepHeader, batchCardPhoto, batchGradeLabel } from "./_layout";

export default function MultiConfirmScreen() {
  const router = useRouter();
  const { batchId, selectedIds, pricingData } = useLocalSearchParams<{ batchId: string; selectedIds: string; pricingData: string }>();
  const idArray = (selectedIds || "").split(",").filter(Boolean);
  const pricing = pricingData ? JSON.parse(pricingData) : {};

  const { data: job } = useQuery({
    queryKey: ["batch_jobs", batchId],
    queryFn: () => batchService.getJob(batchId as string),
    enabled: !!batchId,
  });

  const cards = (job?.resultsJson || []).filter((c: any) => idArray.includes(c.id));

  const [isSubmitting, setIsSubmitting] = useState(false);

  const totalPaid = cards.reduce((acc: number, card: any) => {
    return acc + parseFloat(pricing[card.id]?.paidPrice || "0");
  }, 0);

  const totalAsk = cards.reduce((acc: number, card: any) => {
    return acc + parseFloat(pricing[card.id]?.askPrice || "0");
  }, 0);

  const handleConfirm = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      // For each card, call addInventory endpoint
      for (const card of cards) {
        const p = pricing[card.id];
        
        // Mock payload structure based on AddInventoryItem
        const payload: AddInventoryItem = {
          playerName: card.player_name,
          year: card.year,
          setName: card.set_name,
          variation: card.variation,
          cardNumber: card.card_number,
          sport: card.sport,
          gradeCompany: card.grading?.company,
          gradeValue: card.grading?.grade,
          certNumber: card.grading?.cert_number,
          costBasis: parseFloat(p?.paidPrice || "0"),
          currentMarketValue: parseFloat(p?.askPrice || "0"),
        };
        
        // Await the actual network call to save the item
        await inventoryService.addItem(payload);
        console.log("Successfully added card to inventory:", payload);
      }
      
      track("deal_saved", { type: "buy", cards: cards.length });
      haptics.success();
      Toast.show({
        type: "success",
        text1: "Cards added",
        text2: `Added ${cards.length} card${cards.length === 1 ? "" : "s"} to your inventory.`
      });
      router.push("/(tabs)/");
    } catch (err: any) {
      haptics.error();
      Toast.show({
        type: "error",
        text1: "Couldn't add all cards",
        text2: err.message || "Some cards weren't saved. Check your connection and try again."
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const cardWord = `card${cards.length === 1 ? "" : "s"}`;

  return (
    <SafeAreaView style={styles.container}>
      <BuyStepHeader title="Confirm batch" step={3} total={3} />

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24 }}>
        <Text style={styles.intro}>
          You're about to add {cards.length} {cardWord} to your inventory.
        </Text>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Total paid</Text>
          <Text style={styles.summaryValue}>{formatMoney(totalPaid)}</Text>
          <View style={styles.divider} />
          <View style={styles.summaryRow}>
            <Text style={styles.rowLabel}>Cards</Text>
            <Text style={styles.rowValue}>{cards.length}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.rowLabel}>Total target price</Text>
            <Text style={styles.rowValue}>{formatMoney(totalAsk)}</Text>
          </View>
        </View>

        <SectionLabel>Cards</SectionLabel>

        <View style={styles.listCard}>
          {cards.map((card: any, index: number) => {
            const p = pricing[card.id];
            const name = card.player_name || "Unknown player";
            const meta = [[card.year, card.set_name].filter(Boolean).join(" "), card.variation || "Base"]
              .filter(Boolean)
              .join(" · ");
            return (
              <FadeInView
                key={card.id}
                index={index}
                style={[styles.cardRow, index < cards.length - 1 && styles.rowBorder]}
              >
                <CardThumb uri={batchCardPhoto(card)} width={36} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardName} numberOfLines={1}>{name}</Text>
                  <Text style={styles.cardMeta} numberOfLines={1}>{meta}</Text>
                  <View style={{ marginTop: 4 }}>
                    <GradeBadge grade={batchGradeLabel(card)} />
                  </View>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={styles.paidValue}>{formatMoney(p?.paidPrice || "0")}</Text>
                  <Text style={styles.askValue}>Target {formatMoney(p?.askPrice || "0")}</Text>
                </View>
              </FadeInView>
            );
          })}
        </View>
      </ScrollView>

      <BuyFooter>
        <Button
          label={`Add ${cards.length} ${cardWord} to inventory`}
          variant="buy"
          onPress={handleConfirm}
          loading={isSubmitting}
        />
      </BuyFooter>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  intro: { ...TYPE.subhead, color: COLORS.textSecondary, marginBottom: 16 },
  summaryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  summaryLabel: { ...TYPE.overline, color: COLORS.textMuted },
  summaryValue: { ...TYPE.title1, ...TYPE.tabular, color: COLORS.text, marginTop: 4 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: COLORS.border, marginVertical: 16 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  rowLabel: { ...TYPE.subhead, color: COLORS.textSecondary },
  rowValue: { ...TYPE.subhead, ...TYPE.tabular, fontWeight: "600", color: COLORS.text },
  listCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
  },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  cardName: { ...TYPE.subhead, fontWeight: "600", color: COLORS.text },
  cardMeta: { ...TYPE.caption, color: COLORS.textSecondary, marginTop: 2 },
  paidValue: { ...TYPE.subhead, ...TYPE.tabular, fontWeight: "600", color: COLORS.text },
  askValue: { ...TYPE.caption, ...TYPE.tabular, color: COLORS.textMuted, marginTop: 2 },
});
