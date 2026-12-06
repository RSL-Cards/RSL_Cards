import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { View, Text, TextInput, StyleSheet, FlatList } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useDealTabStore } from "../../src/stores/dealTabStore";
import { useInventory } from "../../src/hooks/useCardScan";
import { useActiveDailyLog } from "../../src/hooks/useDashboard";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { Tappable } from "../../src/components/ui/Tappable";
import { IconButton } from "../../src/components/ui/IconButton";
import { CardThumb } from "../../src/components/ui/CardThumb";
import { GradeBadge } from "../../src/components/ui/GradeBadge";
import { SectionLabel } from "../../src/components/ui/SectionLabel";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { FadeInView } from "../../src/components/ui/FadeInView";
import { SkeletonRow } from "../../src/components/ui/Skeleton";
import { Button } from "../../src/components/ui/Button";
import { formatMoneyShort, formatSignedMoney } from "../../src/utils/format";

import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../../src/constants/theme";

const STEP = 1;
const TOTAL_STEPS = 4;

/** "PSA 10", "BGS 9.5" or "Raw", preferring the explicit company/value fields. */
function gradeLabel(card: any): string {
  const company = card?.grade_company ?? card?.gradeCompany;
  const value = card?.grade_value ?? card?.gradeValue;
  if (company && value && String(company).toUpperCase() !== "RAW") return `${company} ${value}`;
  const key = card?.grade_key ?? card?.gradeKey;
  return key ? String(key).replace(/_/g, " ") : "Raw";
}

function StepProgress({ step, total }: { step: number; total: number }) {
  const pct = `${(step / total) * 100}%` as `${number}%`;
  return (
    <View
      style={styles.progressWrap}
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${step} of ${total}`}
      accessibilityValue={{ min: 0, max: total, now: step }}
    >
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: pct }]} />
      </View>
      <Text style={styles.progressCaption}>
        Step {step} of {total}
      </Text>
    </View>
  );
}

/** One calm line saying which daily log the sale will land in. */
function LogPill() {
  const router = useRouter();
  const { data: activeLog, isLoading } = useActiveDailyLog();
  if (isLoading) return null;

  if (activeLog) {
    return (
      <View style={styles.logPill} accessibilityLabel={`Logging to ${activeLog.name}`}>
        <View style={[styles.logDot, { backgroundColor: COLORS.success }]} />
        <Text style={styles.logText} numberOfLines={1}>
          Logging to <Text style={styles.logName}>{activeLog.name}</Text>
        </Text>
      </View>
    );
  }

  return (
    <Tappable
      style={styles.logPill}
      onPress={() => router.replace("/(tabs)")}
      accessibilityLabel="No daily log open. Open a log"
    >
      <View style={[styles.logDot, { backgroundColor: COLORS.warning }]} />
      <Text style={styles.logText} numberOfLines={1}>
        No daily log open
      </Text>
      <Text style={styles.logAction}>Open log</Text>
    </Tappable>
  );
}

export default function SellScanScreen() {
  const router = useRouter();
  const addTab = useDealTabStore((s) => s.addTab);
  const [query, setQuery] = useState("");

  // Live inventory from API (status: 'available' fetches all unlisted and listed available cards)
  const { data: inventoryData, isLoading: inventoryLoading } = useInventory({ status: 'available' });
  const allItems = inventoryData?.items ?? [];
  const filtered =
    query.trim().length === 0
      ? allItems
      : allItems.filter(
          (c: any) =>
            c.player_name?.toLowerCase().includes(query.toLowerCase()) ||
            c.set_name?.toLowerCase().includes(query.toLowerCase()) ||
            String(c.year ?? "").includes(query),
        );

  const handleSelectCard = (card: any) => {
    addTab({ type: "sell", step: 2, cardData: card });
    router.push("/sell/price");
  };

  const hasQuery = query.trim().length > 0;

  const renderRow = ({ item, index }: { item: any; index: number }) => {
    const market = parseFloat(item.current_market_value ?? "0");
    const gain = market - parseFloat(item.cost_basis ?? "0");
    const gainPositive = gain >= 0;
    const meta = [item.year, item.set_name].filter(Boolean).join(" · ");

    const row = (
      <Tappable
        style={styles.row}
        onPress={() => handleSelectCard(item)}
        accessibilityLabel={`${item.player_name}, ${meta}, ${gradeLabel(item)}, ${formatMoneyShort(market)}`}
      >
        <CardThumb uri={item.photos?.[0]} width={40} />
        <View style={styles.rowBody}>
          <Text style={styles.rowName} numberOfLines={1}>
            {item.player_name}
          </Text>
          <View style={styles.rowMetaLine}>
            <GradeBadge grade={gradeLabel(item)} />
            {!!meta && (
              <Text style={styles.rowMeta} numberOfLines={1}>
                {meta}
              </Text>
            )}
          </View>
        </View>
        <View style={styles.rowRight}>
          <Text style={styles.rowPrice}>{formatMoneyShort(market)}</Text>
          <Text style={[styles.rowGain, { color: gainPositive ? COLORS.success : COLORS.dangerText }]}>
            {formatSignedMoney(gain)}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={ICON_SIZE.sm} color={COLORS.textMuted} />
      </Tappable>
    );

    // Only the first screenful fades in; rows mounted while scrolling just appear.
    return index < 10 ? <FadeInView index={index}>{row}</FadeInView> : row;
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader title="Sell" subtitle="Select card" leading="close" />
      <StepProgress step={STEP} total={TOTAL_STEPS} />

      <LogPill />

      {/* Search */}
      <View style={styles.searchRow}>
        <Ionicons name="search-outline" size={ICON_SIZE.md} color={COLORS.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search player, year or set"
          placeholderTextColor={COLORS.textMuted}
          value={query}
          onChangeText={setQuery}
          autoFocus
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel="Search inventory"
        />
        {query.length > 0 && (
          <IconButton
            icon="close-circle"
            label="Clear search"
            size={ICON_SIZE.md}
            color={COLORS.textMuted}
            onPress={() => setQuery("")}
          />
        )}
      </View>

      {inventoryLoading ? (
        <View style={styles.listPad}>
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </View>
      ) : filtered.length === 0 ? (
        hasQuery ? (
          <EmptyState
            icon="search-outline"
            title="No matches"
            message="Try a different player, set or year."
            action={<Button label="Clear search" variant="secondary" onPress={() => setQuery("")} />}
          />
        ) : (
          <EmptyState
            icon="albums-outline"
            title="No cards to sell yet"
            message="Add cards to your inventory first, then record the sale here."
          />
        )
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item: any) => item.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <SectionLabel>
              {`${filtered.length} ${filtered.length === 1 ? "card" : "cards"} available`}
            </SectionLabel>
          }
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          renderItem={renderRow}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },

  progressWrap: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 12, gap: 6 },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.surfaceRaised,
    overflow: "hidden",
  },
  progressFill: { height: 4, borderRadius: 2, backgroundColor: COLORS.brand },
  progressCaption: { ...TYPE.caption, ...TYPE.tabular, color: COLORS.textMuted },

  logPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    maxWidth: "100%",
    gap: 8,
    minHeight: 32,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginHorizontal: 20,
    marginBottom: 12,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  logDot: { width: 8, height: 8, borderRadius: 4 },
  logText: { ...TYPE.footnote, color: COLORS.textSecondary, flexShrink: 1 },
  logName: { color: COLORS.text, fontWeight: "600" },
  logAction: { ...TYPE.footnote, color: COLORS.primaryText, fontWeight: "600" },

  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 48,
    marginHorizontal: 20,
    paddingLeft: 14,
    paddingRight: 2,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchInput: { ...TYPE.body, flex: 1, height: 48, color: COLORS.text },

  listPad: { paddingHorizontal: 20, paddingTop: 12 },
  listContent: { paddingHorizontal: 20, paddingBottom: 32 },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: COLORS.border, marginLeft: 52 },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 72,
    paddingVertical: 10,
  },
  rowBody: { flex: 1, minWidth: 0 },
  rowName: { ...TYPE.headline, color: COLORS.text },
  rowMetaLine: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  rowMeta: { ...TYPE.footnote, color: COLORS.textMuted, flexShrink: 1 },
  rowRight: { alignItems: "flex-end" },
  rowPrice: { ...TYPE.headline, ...TYPE.tabular, color: COLORS.text },
  rowGain: { ...TYPE.caption, ...TYPE.tabular, marginTop: 2 },
});
