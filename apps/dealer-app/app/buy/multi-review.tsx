import React, { useEffect, useState } from "react";
import { View, ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { batchService } from "../../src/services/cardService";
import { Button } from "../../src/components/ui/Button";
import { Tappable } from "../../src/components/ui/Tappable";
import { CardThumb } from "../../src/components/ui/CardThumb";
import { GradeBadge } from "../../src/components/ui/GradeBadge";
import { SectionLabel } from "../../src/components/ui/SectionLabel";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { FadeInView } from "../../src/components/ui/FadeInView";
import { SkeletonRow } from "../../src/components/ui/Skeleton";
import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../../src/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { useDealTabStore } from "../../src/stores/dealTabStore";
import { formatMoney } from "../../src/utils/format";
import { haptics } from "../../src/lib/haptics";
import { BuyFooter, BuyStepHeader, batchCardPhoto, batchGradeLabel } from "./_layout";

export default function MultiReviewScreen() {
  const router = useRouter();
  const { batchId } = useLocalSearchParams<{ batchId: string }>();
  const addTab = useDealTabStore((s) => s.addTab);

  const { data: job, isLoading } = useQuery({
    queryKey: ["batch_jobs", batchId],
    queryFn: () => batchService.getJob(batchId as string),
    enabled: !!batchId,
  });

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (job?.resultsJson) {
      // By default, select all cards
      const allIds = new Set(job.resultsJson.map((c: any) => c.id));
      setSelectedIds(allIds);
    }
  }, [job]);

  const loadFailed = !isLoading && (!job || !job.resultsJson);
  useEffect(() => {
    if (loadFailed) haptics.error();
  }, [loadFailed]);

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <BuyStepHeader title="Review cards" step={1} total={3} />
        <View style={{ paddingHorizontal: 20, paddingTop: 16 }} accessibilityLabel="Loading cards">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </View>
      </SafeAreaView>
    );
  }

  if (!job || !job.resultsJson) {
    return (
      <SafeAreaView style={styles.container}>
        <BuyStepHeader title="Review cards" step={1} total={3} />
        <EmptyState
          icon="alert-circle-outline"
          title="Couldn't load these cards"
          message="Check your connection, then go back and open the scan again."
        />
      </SafeAreaView>
    );
  }

  const toggleSelect = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedIds(newSet);
  };

  const handleNext = () => {
    router.push({
      pathname: "/buy/multi-price",
      params: { batchId, selectedIds: Array.from(selectedIds).join(",") }
    });
  };

  const results: any[] = job.resultsJson;

  return (
    <SafeAreaView style={styles.container}>
      <BuyStepHeader title="Review cards" step={1} total={3} />

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24 }}>
        <Text style={styles.intro}>Select the cards you want to add to your inventory.</Text>
        <SectionLabel>{`${selectedIds.size} of ${results.length} selected`}</SectionLabel>

        {results.map((card: any, index: number) => {
          const isSelected = selectedIds.has(card.id);
          const activeLowest = card.comps?.snapshots?.[0]?.lowestActive || "0.00";
          const avgSold = card.comps?.snapshots?.[0]?.avgSoldPrice || "0.00";
          const name = card.player_name || "Unknown player";
          const meta = [[card.year, card.set_name].filter(Boolean).join(" "), card.variation || "Base"]
            .filter(Boolean)
            .join(" · ");

          return (
            <FadeInView key={card.id} index={index}>
              <Tappable
                style={[styles.cardRow, isSelected && styles.cardRowSelected]}
                onPress={() => toggleSelect(card.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={`${name}, ${meta}, ${batchGradeLabel(card)}`}
              >
                <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                  {isSelected && <Ionicons name="checkmark" size={ICON_SIZE.sm} color={COLORS.white} />}
                </View>
                <CardThumb uri={batchCardPhoto(card)} width={44} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardName} numberOfLines={1}>{name}</Text>
                  <Text style={styles.cardMeta} numberOfLines={1}>{meta}</Text>
                  <View style={{ marginTop: 6 }}>
                    <GradeBadge grade={batchGradeLabel(card)} />
                  </View>

                  <View style={styles.statsRow}>
                    <View>
                      <Text style={styles.statLabel}>Avg sold</Text>
                      <Text style={styles.statValue}>{formatMoney(avgSold)}</Text>
                    </View>
                    <View>
                      <Text style={styles.statLabel}>Lowest active</Text>
                      <Text style={styles.statValue}>{formatMoney(activeLowest)}</Text>
                    </View>
                  </View>
                </View>
              </Tappable>
            </FadeInView>
          );
        })}
      </ScrollView>

      <BuyFooter>
        <Button
          label={`Set prices for ${selectedIds.size} card${selectedIds.size === 1 ? "" : "s"}`}
          variant="buy"
          onPress={handleNext}
          disabled={selectedIds.size === 0}
        />
      </BuyFooter>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  intro: { ...TYPE.subhead, color: COLORS.textSecondary },
  cardRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: COLORS.surface,
    padding: 12,
    borderRadius: RADIUS.lg,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardRowSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surfaceRaised,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: RADIUS.xs,
    borderWidth: 2,
    borderColor: COLORS.textMuted,
    marginTop: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  cardName: { ...TYPE.headline, color: COLORS.text },
  cardMeta: { ...TYPE.footnote, color: COLORS.textSecondary, marginTop: 2 },
  statsRow: { flexDirection: "row", gap: 24, marginTop: 10 },
  statLabel: { ...TYPE.caption, color: COLORS.textMuted },
  statValue: { ...TYPE.subhead, ...TYPE.tabular, fontWeight: "600", color: COLORS.text, marginTop: 2 },
});
