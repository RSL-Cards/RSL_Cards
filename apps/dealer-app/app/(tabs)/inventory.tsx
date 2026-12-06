import { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { useInventory, useInventorySummary } from "../../src/hooks/useCardScan";
import { useAuthStore } from "../../src/stores/authStore";
import { COLORS, SPACING, RADIUS, TYPE, ICON_SIZE } from "../../src/constants/theme";
import { Surface } from "../../src/components/ui/Surface";
import { Button } from "../../src/components/ui/Button";
import { Tappable } from "../../src/components/ui/Tappable";
import { IconButton } from "../../src/components/ui/IconButton";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { CardThumb } from "../../src/components/ui/CardThumb";
import { GradeBadge } from "../../src/components/ui/GradeBadge";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { FadeInView } from "../../src/components/ui/FadeInView";
import { SkeletonRow } from "../../src/components/ui/Skeleton";
import { SectionLabel } from "../../src/components/ui/SectionLabel";
import { formatMoney, formatMoneyShort, formatSignedMoney, formatPercent } from "../../src/utils/format";
import { useSyncStore } from "../../src/stores/syncStore";

const ALL_SPORTS = [
  { key: "Football", iconName: "american-football-outline" as const },
  { key: "Baseball", iconName: "baseball-outline" as const },
  { key: "Basketball", iconName: "basketball-outline" as const },
  { key: "Hockey", iconName: "trophy-outline" as const },
  { key: "Soccer", iconName: "football-outline" as const },
  { key: "MMA", iconName: "fitness-outline" as const },
  { key: "Other", iconName: "medal-outline" as const },
];

/** Space left under the last row so the floating "Ask RSL" button never covers it. */
const LIST_BOTTOM_PADDING = 140;

export function getGradeConfig(gradeKey?: string, item?: any) {
  const company = (item?.grade_company || item?.gradeCompany || '').toUpperCase().trim()
  const value = (item?.grade_value || item?.gradeValue || '').trim()

  if (gradeKey === 'RAW' || company === 'RAW') {
    return { bg: COLORS.zinc800, color: COLORS.zinc400, label: 'RAW' }
  }

  let finalCompany = company || 'PSA'
  let finalValue = value

  if (gradeKey) {
    if (gradeKey.includes('_')) {
      const parts = gradeKey.split('_')
      if (!company) finalCompany = parts[0].toUpperCase()
      if (!value) finalValue = parts.slice(1).join('.')
    } else if (gradeKey.includes(' ')) {
      const parts = gradeKey.split(' ')
      if (!company) finalCompany = parts[0].toUpperCase()
      if (!value) finalValue = parts.slice(1).join('.')
    } else if (/^\d+(?:\.\d+)?$/.test(gradeKey.trim())) {
      if (!company) finalCompany = 'PSA'
      if (!value) finalValue = gradeKey.trim()
    }
  }

  if (!finalValue && gradeKey) {
    finalValue = gradeKey
  }

  const label = `${finalCompany} ${finalValue}`.trim()

  let bg = COLORS.zinc800
  let color = COLORS.warning

  if (finalCompany === 'PSA') {
    if (finalValue === '10') {
      bg = COLORS.warning
      color = COLORS.zinc950
    } else {
      bg = COLORS.zinc800
      color = COLORS.warning
    }
  } else if (finalCompany === 'BGS') {
    bg = COLORS.primaryLight
    color = COLORS.white
  } else if (finalCompany === 'SGC') {
    bg = COLORS.zinc800
    color = COLORS.success
  } else if (finalCompany === 'CGC') {
    bg = '#0088FF'
    color = COLORS.white
  }

  return { bg, color, label }
}

function StatusDot({ status }: { status: string }) {
  const isListed = status === "listed";
  const label = status ? status.charAt(0).toUpperCase() + status.slice(1) : "";
  return (
    <View style={styles.statusWrap}>
      <View style={[styles.statusDot, { backgroundColor: isListed ? COLORS.success : COLORS.textMuted }]} />
      <Text style={[styles.caption, { color: isListed ? COLORS.success : COLORS.textMuted }]}>{label}</Text>
    </View>
  );
}

function InventoryCard({ item, index }: { item: any; index: number }) {
  const router = useRouter();
  const costBasis = parseFloat(item.cost_basis ?? "0");
  const maxActive = parseFloat(item.grade_highest_active ?? item.max_active_listing_price ?? "0");
  const marketValue = maxActive > 0 ? maxActive : parseFloat(item.current_market_value ?? "0");
  const unrealizedGain = marketValue > 0 ? marketValue - costBasis : 0;
  const unrealizedGainPct =
    costBasis > 0 && marketValue > 0
      ? Math.round(((marketValue - costBasis) / costBasis) * 100)
      : 0;
  const dbDate = item.added_at || item.addedAt;
  let addedAt = new Date();
  if (dbDate) {
    let dateStr = dbDate;
    if (typeof dateStr === "string") {
      // Convert Postgres "2026-04-28 18:18:26.688438+00" to valid ISO "2026-04-28T18:18:26Z"
      dateStr = dateStr.replace(" ", "T").replace(/\.\d+/, "");
      if (dateStr.endsWith("+00")) dateStr = dateStr.replace("+00", "Z");
    }
    const parsed = new Date(dateStr);
    if (!isNaN(parsed.getTime())) {
      addedAt = parsed;
    }
  }
  const daysHeld = Math.max(1, Math.ceil((Date.now() - addedAt.getTime()) / 86400000));
  const isAging = daysHeld >= 60;
  const gainColor = unrealizedGain >= 0 ? COLORS.success : COLORS.dangerText;
  const status = item.listing_status ?? "unlisted";
  const hasMarket = marketValue > 0;
  const gradeLabel = getGradeConfig(item.grade_key, item).label;

  const setLine = [
    [item.year, item.set_name].filter(Boolean).join(" "),
    item.variation || null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <FadeInView index={index}>
      <Tappable
        onPress={() => router.push(`/inventory/${item.id}`)}
        accessibilityLabel={`${item.player_name}, ${gradeLabel}`}
        accessibilityHint="Opens card details"
        style={styles.card}
      >
        <View>
          <CardThumb uri={item.photos?.[0]} width={56} />
          {item.quantity > 1 && (
            <View style={styles.qtyBadge}>
              <Text style={styles.qtyBadgeText}>×{item.quantity}</Text>
            </View>
          )}
        </View>

        <View style={{ flex: 1, marginLeft: 12 }}>
          {/* Name + grade */}
          <View style={styles.row}>
            <Text style={styles.playerName} numberOfLines={1}>
              {item.player_name}
            </Text>
            <GradeBadge grade={gradeLabel} />
          </View>

          {/* Set info */}
          {!!setLine && (
            <Text style={styles.setLine} numberOfLines={1}>
              {setLine}
            </Text>
          )}

          {/* Prices */}
          <View style={[styles.row, { marginTop: 10, gap: 0 }]}>
            <View style={styles.priceBlock}>
              <Text style={styles.priceLabel}>Cost</Text>
              <Text style={[styles.priceValue, { color: COLORS.textSecondary }]} numberOfLines={1}>
                {formatMoneyShort(costBasis)}
              </Text>
            </View>
            <View style={styles.priceBlock}>
              <Text style={styles.priceLabel}>Market</Text>
              <Text style={styles.priceValue} numberOfLines={1}>
                {hasMarket ? formatMoneyShort(marketValue) : "—"}
              </Text>
            </View>
            <View style={[styles.priceBlock, { alignItems: "flex-end" }]}>
              <Text style={styles.priceLabel}>P&amp;L</Text>
              <Text style={[styles.priceValue, { color: hasMarket ? gainColor : COLORS.textMuted }]} numberOfLines={1}>
                {hasMarket ? formatSignedMoney(unrealizedGain) : "—"}
              </Text>
            </View>
          </View>

          {/* Status, return, days held */}
          <View style={[styles.row, { marginTop: 8 }]}>
            <StatusDot status={status} />
            <View style={{ flex: 1 }} />
            {hasMarket && (
              <Text style={[styles.caption, TYPE.tabular, { color: gainColor, marginRight: 12 }]}>
                {formatPercent(unrealizedGainPct)}
              </Text>
            )}
            <View
              style={styles.daysWrap}
              accessible
              accessibilityLabel={`Held ${daysHeld} ${daysHeld === 1 ? "day" : "days"}${isAging ? ", aging" : ""}`}
            >
              {isAging && <Ionicons name="time-outline" size={ICON_SIZE.sm} color={COLORS.warning} />}
              <Text style={[styles.caption, TYPE.tabular, { color: isAging ? COLORS.warning : COLORS.textMuted }]}>
                {daysHeld}d
              </Text>
            </View>
          </View>
        </View>
      </Tappable>
    </FadeInView>
  );
}

function InventoryScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [showSyncModal, setShowSyncModal] = useState(false);

  const pendingTxs = useSyncStore((s) => s.pendingTransactions);
  const pendingExps = useSyncStore((s) => s.pendingExpenses);
  const syncedItems = useSyncStore((s) => s.syncedItems);
  const isSyncing = useSyncStore((s) => s.isSyncing);
  const syncStatus = useSyncStore((s) => s.syncStatus);
  const syncNow = useSyncStore((s) => s.syncNow);
  const retryFailed = useSyncStore((s) => s.retryFailed);
  const clearFailed = useSyncStore((s) => s.clearFailed);

  const pendingCount = pendingTxs.filter((t) => t.status === "pending").length + pendingExps.filter((e) => e.status === "pending").length;
  const failedCount = pendingTxs.filter((t) => t.status === "failed").length + pendingExps.filter((e) => e.status === "failed").length;

  const userSports = useAuthStore((s) => s.user?.sports ?? []);
  const sportTabs = [
    { key: "All", iconName: "apps-outline" as const },
    ...ALL_SPORTS.filter((s) =>
      userSports.some((us) => us.toLowerCase() === s.key.toLowerCase()),
    ),
  ];
  const [selectedSport, setSelectedSport] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState<"active" | "sold">("active");
  const sport =
    selectedSport === "All" ? undefined : selectedSport.toLowerCase();

  const [page, setPage] = useState(1);
  const [allItems, setAllItems] = useState<any[]>([]);
  const [isFetchingNextPage, setIsFetchingNextPage] = useState(false);

  const { data: inventoryData, isLoading, isRefetching, refetch } = useInventory({
    sport,
    status: selectedStatus === "active" ? undefined : "sold",
    page,
    limit: 5,
  });
  const { data: summary } = useInventorySummary();

  useEffect(() => {
    setPage(1);
    setAllItems([]);
  }, [selectedSport, selectedStatus]);

  useEffect(() => {
    if (inventoryData?.items) {
      if (page === 1) {
        setAllItems(inventoryData.items);
      } else {
        setAllItems((prev) => {
          const existingIds = new Set(prev.map((i) => i.id));
          const newItems = inventoryData.items.filter((i: any) => !existingIds.has(i.id));
          return [...prev, ...newItems];
        });
      }
      setIsFetchingNextPage(false);
    }
  }, [inventoryData, page]);

  const totalFilteredCards = inventoryData?.pagination?.total ?? 0;
  const hasMore = allItems.length < totalFilteredCards;

  const handleLoadMore = () => {
    if (hasMore && !isFetchingNextPage) {
      setIsFetchingNextPage(true);
      setPage((prev) => prev + 1);
    }
  };

  const handleRefresh = async () => {
    setPage(1);
    await refetch();
  };

  const renderFooter = () => {
    if (allItems.length === 0) return null;
    if (!hasMore) {
      return (
        <View style={styles.footerContainer}>
          <Text style={[styles.caption, { color: COLORS.textMuted }]}>
            Showing all {totalFilteredCards} {totalFilteredCards === 1 ? "card" : "cards"}
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.footerContainer}>
        {isFetchingNextPage ? (
          <ActivityIndicator color={COLORS.textSecondary} size="small" style={{ height: 48 }} />
        ) : (
          <Button
            label={`Load more (${allItems.length} of ${totalFilteredCards})`}
            variant="secondary"
            onPress={handleLoadMore}
          />
        )}
      </View>
    );
  };

  let calculatedTotalCost = 0;
  let calculatedTotalMarket = 0;

  if (selectedStatus === "active" && Array.isArray(allItems) && allItems.length > 0) {
    allItems.forEach((item: any) => {
      const qty = Number(item.quantity || 1);
      const cost = parseFloat(item.cost_basis || "0");
      const maxActive = parseFloat(item.grade_highest_active ?? item.max_active_listing_price ?? "0");
      const market = maxActive > 0 ? maxActive : parseFloat(item.current_market_value || "0");

      calculatedTotalCost += cost * qty;
      calculatedTotalMarket += market * qty;
    });
  }

  const totalCards = Number(summary?.total_cards ?? allItems.length);
  const totalCost = calculatedTotalCost > 0 ? calculatedTotalCost : parseFloat(summary?.total_cost_basis ?? "0");
  const totalMarket = calculatedTotalMarket > 0 ? calculatedTotalMarket : parseFloat(summary?.total_market_value ?? "0");
  const totalGain = totalMarket - totalCost;
  const totalGainPct =
    totalCost > 0 ? Math.round((totalGain / totalCost) * 100) : 0;
  const gainColor = totalGain >= 0 ? COLORS.success : COLORS.dangerText;

  const syncIcon: keyof typeof Ionicons.glyphMap =
    failedCount > 0 ? "cloud-offline-outline" : pendingCount > 0 ? "sync-outline" : "cloud-done-outline";
  const syncColor = failedCount > 0 ? COLORS.dangerText : pendingCount > 0 ? COLORS.warning : COLORS.textSecondary;
  const syncLabel =
    failedCount > 0
      ? "Sync status: some records failed to sync"
      : pendingCount > 0
        ? "Sync status: records waiting to sync"
        : "Sync status: everything is synced";

  const isInitialLoad = isLoading && allItems.length === 0;

  const listHeader = (
    <View>
      {/* ── ACTIONS ── */}
      <View style={styles.actionRow}>
        <Button
          label="Trade"
          onPress={() => router.push("/trade")}
          variant="secondary"
          icon="swap-horizontal-outline"
          style={styles.actionButton}
        />
        <Button
          label="Add existing card"
          onPress={() => router.push("/buy/existing")}
          icon="add"
          style={styles.actionButton}
        />
      </View>

      {/* ── ACTIVE / HISTORY SWITCHER ── */}
      <View style={styles.segment} accessibilityRole="tablist">
        {[
          { key: "active", label: "Active" },
          { key: "sold", label: "History" },
        ].map((t) => {
          const isActive = selectedStatus === t.key;
          return (
            <Tappable
              key={t.key}
              style={[styles.segmentButton, isActive && styles.segmentButtonActive]}
              onPress={() => setSelectedStatus(t.key as any)}
              pressScale={0.98}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
            >
              <Text style={[styles.segmentText, { color: isActive ? COLORS.text : COLORS.textMuted }]}>
                {t.label}
              </Text>
            </Tappable>
          );
        })}
      </View>

      {/* ── SUMMARY STRIP ── */}
      {selectedStatus === "active" && (
        <View style={styles.summaryStrip}>
          <View style={styles.summaryCell}>
            <Text style={styles.overline} numberOfLines={1}>Cost basis</Text>
            <Text style={[styles.summaryValue, { color: COLORS.textSecondary }]} numberOfLines={1}>
              {formatMoneyShort(totalCost)}
            </Text>
          </View>
          <View style={[styles.summaryCell, styles.summaryCellDivider]}>
            <Text style={styles.overline} numberOfLines={1}>Market</Text>
            <Text style={styles.summaryValue} numberOfLines={1}>
              {totalMarket > 0 ? formatMoneyShort(totalMarket) : "—"}
            </Text>
          </View>
          <View style={[styles.summaryCell, styles.summaryCellDivider]}>
            <Text style={styles.overline} numberOfLines={1}>Unrealized</Text>
            <Text style={[styles.summaryValue, { color: totalMarket > 0 ? gainColor : COLORS.textMuted }]} numberOfLines={1}>
              {totalMarket > 0 ? formatSignedMoney(totalGain) : "—"}
            </Text>
            {totalMarket > 0 && (
              <Text
                style={[styles.caption, TYPE.tabular, { color: gainColor, marginTop: 2 }]}
                accessibilityLabel={`Gain ${formatPercent(totalGainPct)}`}
              >
                {formatPercent(totalGainPct)}
              </Text>
            )}
          </View>
        </View>
      )}

      {/* ── SPORT FILTERS ── */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={styles.chipRow}
      >
        {sportTabs.map((s) => {
          const isActive = selectedSport === s.key;
          return (
            <Tappable
              key={s.key}
              style={[styles.filterChip, isActive && styles.filterChipActive]}
              onPress={() => setSelectedSport(s.key)}
              pressScale={0.95}
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={s.key === "All" ? "All sports" : s.key}
            >
              <Ionicons
                name={s.iconName}
                size={ICON_SIZE.sm}
                color={isActive ? COLORS.white : COLORS.textSecondary}
              />
              <Text style={[styles.chipText, { color: isActive ? COLORS.white : COLORS.textSecondary }]}>
                {s.key}
              </Text>
            </Tappable>
          );
        })}
      </ScrollView>
    </View>
  );

  const listEmpty = isInitialLoad ? (
    <View style={{ paddingHorizontal: 20 }}>
      {[0, 1, 2, 3].map((i) => (
        <SkeletonRow key={i} />
      ))}
    </View>
  ) : selectedSport !== "All" ? (
    <EmptyState
      icon="filter-outline"
      title={selectedStatus === "active" ? `No ${selectedSport} cards` : `No ${selectedSport} sales yet`}
      message="Try another sport or show everything."
      action={<Button label="Show all sports" variant="secondary" onPress={() => setSelectedSport("All")} />}
    />
  ) : selectedStatus === "sold" ? (
    <EmptyState
      icon="receipt-outline"
      title="No sales yet"
      message="Cards you sell or trade away show up here."
    />
  ) : (
    <EmptyState
      icon="albums-outline"
      title="No cards yet"
      message="Cards you buy or add show up here."
      action={<Button label="Add existing card" icon="add" onPress={() => router.push("/buy/existing")} />}
    />
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }}>
      <ScreenHeader
        size="large"
        title="Inventory"
        subtitle={selectedStatus === "active" ? `${totalCards} active ${totalCards === 1 ? "card" : "cards"}` : `${totalFilteredCards} sold or traded`}
        trailing={
          <IconButton
            icon={syncIcon}
            label={syncLabel}
            color={syncColor}
            variant="filled"
            badge={failedCount > 0 ? failedCount : pendingCount}
            onPress={() => setShowSyncModal(true)}
          />
        }
      />

      <FlatList
        data={isInitialLoad ? [] : allItems}
        keyExtractor={(item: any) => item.id}
        renderItem={({ item, index }: any) => <InventoryCard item={item} index={index} />}
        ListHeaderComponent={listHeader}
        contentContainerStyle={{ paddingBottom: LIST_BOTTOM_PADDING }}
        showsVerticalScrollIndicator={false}
        onRefresh={handleRefresh}
        refreshing={isRefetching}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={listEmpty}
      />

      {/* ── SYNC MODAL ── */}
      <Modal
        visible={showSyncModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowSyncModal(false)}
      >
        <View style={styles.modalOverlay}>
          <SafeAreaView style={styles.modalContainer}>
            <ScreenHeader
              title="Sync status"
              leading="close"
              onLeadingPress={() => setShowSyncModal(false)}
            />

            <ScrollView contentContainerStyle={styles.modalContent} showsVerticalScrollIndicator={false}>
              {/* Status card */}
              <Surface variant="default" padding="md" style={styles.statusCard}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  {isSyncing ? (
                    <ActivityIndicator size="small" color={COLORS.primaryText} />
                  ) : failedCount > 0 ? (
                    <Ionicons name="alert-circle-outline" size={ICON_SIZE.lg} color={COLORS.dangerText} />
                  ) : pendingCount > 0 ? (
                    <Ionicons name="sync-outline" size={ICON_SIZE.lg} color={COLORS.warning} />
                  ) : (
                    <Ionicons name="cloud-done-outline" size={ICON_SIZE.lg} color={COLORS.success} />
                  )}
                  <Text style={[styles.rowTitle, { flex: 1 }]}>
                    {isSyncing
                      ? "Syncing your records…"
                      : failedCount > 0
                        ? `${failedCount} ${failedCount === 1 ? "record" : "records"} couldn't sync`
                        : pendingCount > 0
                          ? `${pendingCount} ${pendingCount === 1 ? "record" : "records"} waiting to sync`
                          : "Everything is synced"}
                  </Text>
                </View>

                {!isSyncing && (pendingCount > 0 || failedCount > 0) && (
                  <View style={{ flexDirection: "row", gap: 12, marginTop: 16 }}>
                    {pendingCount > 0 && (
                      <Button
                        label="Sync now"
                        onPress={() => syncNow(queryClient)}
                        style={{ flex: 1 }}
                      />
                    )}
                    {failedCount > 0 && (
                      <>
                        <Button
                          label="Retry"
                          onPress={() => retryFailed(queryClient)}
                          style={{ flex: 1 }}
                        />
                        <Button
                          label="Clear"
                          variant="secondary"
                          onPress={clearFailed}
                          style={{ flex: 1 }}
                        />
                      </>
                    )}
                  </View>
                )}
              </Surface>

              {/* Pending transactions */}
              {pendingTxs.filter(t => t.status === "pending").length > 0 && (
                <View>
                  <SectionLabel>Pending transactions</SectionLabel>
                  {pendingTxs.filter(t => t.status === "pending").map((t) => (
                    <Surface key={t.localId} padding="md" style={styles.syncItemRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle}>
                          {t.type.charAt(0).toUpperCase() + t.type.slice(1)}: {t.payload.playerName || "Card"}
                        </Text>
                        <Text style={[styles.caption, { color: COLORS.textMuted, marginTop: 2 }]}>
                          Saved offline at {new Date(t.createdAt).toLocaleTimeString()}
                        </Text>
                      </View>
                      <View style={[styles.statusBadge, styles.statusBadgeWarning]}>
                        <Text style={[styles.statusBadgeText, { color: COLORS.warning }]}>PENDING</Text>
                      </View>
                    </Surface>
                  ))}
                </View>
              )}

              {/* Pending expenses */}
              {pendingExps.filter(e => e.status === "pending").length > 0 && (
                <View>
                  <SectionLabel>Pending expenses</SectionLabel>
                  {pendingExps.filter(e => e.status === "pending").map((e) => (
                    <Surface key={e.localId} padding="md" style={styles.syncItemRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle}>
                          Expense: {e.payload.category} · {formatMoney(e.payload.amount)}
                        </Text>
                        <Text style={[styles.caption, { color: COLORS.textMuted, marginTop: 2 }]}>
                          Saved offline at {new Date(e.createdAt).toLocaleTimeString()}
                        </Text>
                      </View>
                      <View style={[styles.statusBadge, styles.statusBadgeWarning]}>
                        <Text style={[styles.statusBadgeText, { color: COLORS.warning }]}>PENDING</Text>
                      </View>
                    </Surface>
                  ))}
                </View>
              )}

              {/* Failed entries */}
              {(pendingTxs.some(t => t.status === "failed") || pendingExps.some(e => e.status === "failed")) && (
                <View>
                  <SectionLabel style={{ color: COLORS.dangerText }}>Couldn't sync</SectionLabel>
                  {pendingTxs.filter(t => t.status === "failed").map((t) => (
                    <Surface key={t.localId} padding="md" style={styles.syncItemRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle}>
                          {t.type.charAt(0).toUpperCase() + t.type.slice(1)}: {t.payload.playerName || "Card"}
                        </Text>
                        <Text style={[styles.caption, { color: COLORS.dangerText, marginTop: 4 }]}>
                          {t.error}
                        </Text>
                      </View>
                    </Surface>
                  ))}
                  {pendingExps.filter(e => e.status === "failed").map((e) => (
                    <Surface key={e.localId} padding="md" style={styles.syncItemRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle}>
                          Expense: {e.payload.category} · {formatMoney(e.payload.amount)}
                        </Text>
                        <Text style={[styles.caption, { color: COLORS.dangerText, marginTop: 4 }]}>
                          {e.error}
                        </Text>
                      </View>
                    </Surface>
                  ))}
                </View>
              )}

              {/* Sync history */}
              {syncedItems.length > 0 && (
                <View>
                  <SectionLabel>Recently synced</SectionLabel>
                  {syncedItems.map((item) => (
                    <Surface key={item.localId} padding="md" style={styles.syncItemRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.rowTitle, { fontWeight: "500" }]}>
                          {item.description}
                        </Text>
                        <Text style={[styles.caption, { color: COLORS.textMuted, marginTop: 2 }]}>
                          Synced {new Date(item.timestamp).toLocaleString()}
                        </Text>
                      </View>
                      <View style={[styles.statusBadge, styles.statusBadgeSuccess]}>
                        <Text style={[styles.statusBadgeText, { color: COLORS.success }]}>SYNCED</Text>
                      </View>
                    </Surface>
                  ))}
                </View>
              )}

              {pendingCount === 0 && failedCount === 0 && syncedItems.length === 0 && (
                <EmptyState
                  icon="cloud-done-outline"
                  title="Nothing to sync"
                  message="Sales and expenses you record offline will show up here until they sync."
                />
              )}
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  caption: { ...TYPE.caption },
  overline: { ...TYPE.overline, color: COLORS.textMuted },

  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  actionButton: {
    flex: 1,
  },

  segment: {
    flexDirection: "row",
    height: 44,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 4,
    marginHorizontal: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  segmentButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: RADIUS.sm,
  },
  segmentButtonActive: {
    backgroundColor: COLORS.surfaceRaised,
  },
  segmentText: { ...TYPE.subhead, fontWeight: "600" },

  summaryStrip: {
    flexDirection: "row",
    marginHorizontal: 20,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 12,
  },
  summaryCell: {
    flex: 1,
    paddingHorizontal: 10,
  },
  summaryCellDivider: { borderLeftWidth: 1, borderLeftColor: COLORS.border },
  summaryValue: {
    ...TYPE.headline,
    ...TYPE.tabular,
    fontWeight: "700",
    color: COLORS.text,
    marginTop: 4,
  },

  chipRow: {
    paddingHorizontal: 20,
    gap: 8,
    paddingTop: 12,
    paddingBottom: 12,
    alignItems: "center",
  },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    height: 36,
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { ...TYPE.subhead, fontWeight: "600" },

  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginHorizontal: 20,
    marginBottom: 8,
    padding: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  qtyBadge: {
    position: "absolute",
    bottom: -4,
    right: -6,
    minWidth: 24,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: RADIUS.xs,
    backgroundColor: COLORS.primary,
    borderWidth: 2,
    borderColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyBadgeText: { ...TYPE.caption, ...TYPE.tabular, lineHeight: 14, fontWeight: "700", color: COLORS.white },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  playerName: { ...TYPE.headline, color: COLORS.text, flex: 1 },
  setLine: { ...TYPE.footnote, color: COLORS.textMuted, marginTop: 2 },
  priceBlock: { flex: 1 },
  priceLabel: { ...TYPE.caption, color: COLORS.textMuted },
  priceValue: {
    ...TYPE.callout,
    ...TYPE.tabular,
    fontWeight: "600",
    color: COLORS.text,
    marginTop: 1,
  },
  statusWrap: { flexDirection: "row", alignItems: "center", gap: 6 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  daysWrap: { flexDirection: "row", alignItems: "center", gap: 4 },

  footerContainer: {
    paddingTop: 16,
    paddingBottom: 8,
    alignItems: "center",
    justifyContent: "center",
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  modalContainer: {
    flex: 1,
  },
  modalContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 48,
  },
  statusCard: {
    borderRadius: RADIUS.lg,
  },
  rowTitle: { ...TYPE.callout, fontWeight: "600", color: COLORS.text },
  syncItemRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 8,
    borderRadius: RADIUS.md,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.xs,
    borderWidth: 1,
  },
  statusBadgeWarning: {
    backgroundColor: COLORS.surfaceRaised,
    borderColor: COLORS.border,
  },
  statusBadgeSuccess: {
    backgroundColor: COLORS.surfaceRaised,
    borderColor: COLORS.border,
  },
  statusBadgeText: { ...TYPE.caption, fontWeight: "700", letterSpacing: 0.4 },
});

// Export without error boundary for now
export default InventoryScreen;
