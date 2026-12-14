import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useState, useMemo, useCallback, useEffect } from "react";
import { useLocalSearchParams } from "expo-router";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  Modal,
  Alert,
  RefreshControl,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  StyleProp,
  ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../src/lib/apiClient";
import { track } from "../../src/lib/analytics";
import { useAuthStore } from "../../src/stores/authStore";
import {
  useDailyStats,
  useReport,
  useDailyLogs,
  useDailyLogTransactions,
  useRefetchDashboardOnFocus,
  DailyLog,
} from "../../src/hooks/useDashboard";
import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../../src/constants/theme";
import { Button } from "../../src/components/ui/Button";
import { Tappable } from "../../src/components/ui/Tappable";
import { IconButton } from "../../src/components/ui/IconButton";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { SectionLabel } from "../../src/components/ui/SectionLabel";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { FadeInView } from "../../src/components/ui/FadeInView";
import { Skeleton } from "../../src/components/ui/Skeleton";
import { formatMoney, formatMoneyShort, formatPercent } from "../../src/utils/format";
import { EditTransactionModal, TransactionToEdit } from "../../src/components/ui/EditTransactionModal";

type Period = "today" | "week" | "month" | "ytd";
type TopTab = "performance" | "logs";

/** Room for the floating "Ask RSL" button and tab bar so they never cover content. */
const FLOATING_CLEARANCE = 140;

const toNum = (v: string | number | null | undefined) => {
  const n = parseFloat(String(v ?? "0"));
  return Number.isFinite(n) ? n : 0;
};

function fmtDate(dateVal: any, includeTime: boolean = true) {
  if (!dateVal) return "—";
  try {
    let d: Date;
    if (dateVal instanceof Date) {
      d = dateVal;
    } else {
      let cleaned = String(dateVal).trim();
      if (cleaned.includes(" ") && !cleaned.includes("T")) {
        cleaned = cleaned.replace(" ", "T");
      }
      if (cleaned.match(/[+-]\d{2}$/)) {
        cleaned = cleaned + ":00";
      }
      d = new Date(cleaned);
    }

    if (isNaN(d.getTime())) {
      return String(dateVal);
    }
    const day = d.getDate();
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const month = months[d.getMonth()];
    const year = d.getFullYear();
    const datePart = `${day} ${month}, ${year}`;
    if (includeTime) {
      const timePart = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return `${datePart}, ${timePart}`;
    }
    return datePart;
  } catch (e) {
    return String(dateVal);
  }
}

function fmtTime(dateVal: any) {
  if (!dateVal) return "—";
  try {
    let d: Date;
    if (dateVal instanceof Date) {
      d = dateVal;
    } else {
      let cleaned = String(dateVal).trim();
      if (cleaned.includes(" ") && !cleaned.includes("T")) {
        cleaned = cleaned.replace(" ", "T");
      }
      if (cleaned.match(/[+-]\d{2}$/)) {
        cleaned = cleaned + ":00";
      }
      d = new Date(cleaned);
    }

    if (isNaN(d.getTime())) {
      return String(dateVal);
    }
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch (e) {
    return String(dateVal);
  }
}

// ─── Small building blocks ───

/** One segmented control style for both the view switcher and the period picker. */
function Segmented<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.segment, style]} accessibilityRole="tablist">
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <Tappable
            key={opt.key}
            style={[styles.segmentBtn, active && styles.segmentBtnActive]}
            onPress={() => onChange(opt.key)}
            pressScale={0.98}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextActive]} numberOfLines={1}>
              {opt.label}
            </Text>
          </Tappable>
        );
      })}
    </View>
  );
}

/** Small uppercase status pill: Open is green, Closed is neutral. */
function StatusPill({ status }: { status: "open" | "closed" | string }) {
  const open = status === "open";
  return (
    <View style={[styles.pill, open ? styles.pillOpen : styles.pillNeutral]}>
      <Text style={[styles.pillText, { color: open ? COLORS.success : COLORS.textSecondary }]}>
        {open ? "Open" : "Closed"}
      </Text>
    </View>
  );
}

function MetricTile({
  label,
  value,
  caption,
  loading,
  index,
  wide,
}: {
  label: string;
  value: string;
  caption?: string;
  loading: boolean;
  index: number;
  wide?: boolean;
}) {
  return (
    <FadeInView index={index} style={wide ? styles.tileWide : styles.tile}>
      <View style={styles.tileInner}>
        <Text style={styles.overline} numberOfLines={1}>{label}</Text>
        {loading ? (
          <Skeleton width="60%" height={22} style={{ marginTop: 8 }} />
        ) : (
          <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>
            {value}
          </Text>
        )}
        {!!caption && <Text style={styles.tileCaption}>{caption}</Text>}
      </View>
    </FadeInView>
  );
}

// ─── Performance ───

function PerformanceTab({ period }: { period: Period }) {
  const userId = useAuthStore((s) => s.user?.id);
  const apiPeriod = period === "today" ? "today" : period === "ytd" ? "ytd" : period;
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  }, [queryClient]);
  
  const { data: dailyStats, isLoading: loadingDaily } = useDailyStats();
  const { data: report, isLoading: loadingReport } = useReport(apiPeriod === "today" ? "week" : apiPeriod);

  const isLoading = period === "today" ? loadingDaily : loadingReport;

  let revenue = 0;
  let purchases = 0;
  let costOfCardsSold = 0;
  let expenses = 0;
  let profit = 0;
  let margin = 0;
  let inventoryCost = 0;

  if (period === "today") {
    revenue = parseFloat(dailyStats?.total_revenue ?? "0");
    purchases = parseFloat(dailyStats?.total_spent ?? "0");
    costOfCardsSold = parseFloat(dailyStats?.cost_of_cards_sold ?? "0");
    expenses = parseFloat(dailyStats?.expenses ?? "0");
    profit = parseFloat(dailyStats?.net_profit ?? "0");
    margin = dailyStats?.avg_margin ?? 0;
    inventoryCost = parseFloat(dailyStats?.current_inventory_cost_basis ?? "0");
  } else {
    revenue = parseFloat(report?.total_revenue ?? "0");
    purchases = parseFloat(report?.total_spent ?? "0");
    costOfCardsSold = parseFloat(report?.cost_of_cards_sold ?? "0");
    expenses = parseFloat(report?.expenses ?? "0");
    profit = parseFloat(report?.net_profit ?? "0");
    margin = report?.avg_margin ?? 0;
    inventoryCost = parseFloat(report?.current_inventory_cost_basis ?? "0");
  }

  const profitColor = profit >= 0 ? COLORS.success : COLORS.dangerText;

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={COLORS.textSecondary}
          colors={[COLORS.primary]}
        />
      }
    >
      {/* Net profit hero */}
      <FadeInView style={styles.hero}>
        <Text style={styles.overline}>Net profit</Text>
        {isLoading ? (
          <>
            <Skeleton width="55%" height={34} style={{ marginTop: 10 }} />
            <Skeleton width="40%" height={14} style={{ marginTop: 10 }} />
          </>
        ) : (
          <>
            <Text
              style={[styles.heroValue, { color: profitColor }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              accessibilityLabel={`Net profit ${formatMoney(profit)}`}
            >
              {formatMoney(profit)}
            </Text>
            <Text style={styles.heroCaption}>
              {formatPercent(margin, false)} margin on {formatMoneyShort(revenue)} revenue
            </Text>
          </>
        )}
      </FadeInView>

      {/* Other figures */}
      <View style={styles.metricsGrid}>
        <MetricTile index={1} label="Revenue" value={formatMoneyShort(revenue)} loading={isLoading} />
        <MetricTile index={2} label="Purchases" value={formatMoneyShort(purchases)} loading={isLoading} />
        <MetricTile index={3} label="Cost of cards sold" value={formatMoneyShort(costOfCardsSold)} loading={isLoading} />
        <MetricTile index={4} label="Expenses" value={formatMoneyShort(expenses)} loading={isLoading} />
        <MetricTile
          index={5}
          wide
          label="Inventory cost"
          value={formatMoneyShort(inventoryCost)}
          caption="What you paid for the cards you still hold"
          loading={isLoading}
        />
      </View>
    </ScrollView>
  );
}

// ─── Daily logs ───

function LogRow({ log, onPress, last }: { log: DailyLog; onPress: () => void; last: boolean }) {
  const profit = toNum(log.stats.profit);
  return (
    <Tappable
      style={[styles.logRow, !last && styles.rowDivider]}
      onPress={onPress}
      accessibilityLabel={`${log.name}, ${log.status === "open" ? "open" : "closed"}, profit ${formatMoney(profit)}`}
    >
      <View style={{ flex: 1, gap: 4 }}>
        <View style={styles.logTitleRow}>
          <Text style={styles.logName} numberOfLines={1}>{log.name}</Text>
          {log.updatedAfterClosing && (
            <View style={[styles.pill, styles.pillWarning]}>
              <Text style={[styles.pillText, { color: COLORS.warning }]}>Edited</Text>
            </View>
          )}
        </View>
        <Text style={styles.logMeta}>
          {log.status === "open" ? "Opened " : ""}
          {fmtDate(log.createdAt, false)}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: 6 }}>
        <Text style={[styles.logProfit, { color: profit >= 0 ? COLORS.success : COLORS.dangerText }]}>
          {formatMoney(profit)}
        </Text>
        <StatusPill status={log.status} />
      </View>
      <Ionicons name="chevron-forward" size={ICON_SIZE.sm} color={COLORS.textMuted} style={{ marginLeft: 8 }} />
    </Tappable>
  );
}

function LogsSkeleton() {
  return (
    <View style={styles.group}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.logRow, i < 2 && styles.rowDivider]}>
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton width="55%" height={16} />
            <Skeleton width="30%" height={12} />
          </View>
          <View style={{ alignItems: "flex-end", gap: 8 }}>
            <Skeleton width={64} height={16} />
            <Skeleton width={48} height={18} />
          </View>
        </View>
      ))}
    </View>
  );
}

function DailyLogsTab() {
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const userId = useAuthStore((s) => s.user?.id);
  const { data: logs, isLoading, refetch } = useDailyLogs();
  
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);
  
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedLog, setSelectedLog] = useState<DailyLog | null>(null);
  
  // Modals
  const [showDetails, setShowDetails] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionToEdit | null>(null);
  
  // Edit form states
  const [editName, setEditName] = useState("");
  const [editStartingCash, setEditStartingCash] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isClosingLog, setIsClosingLog] = useState(false);

  // Transactions list query
  const { data: logTransactions = [], refetch: refetchTxs } = useDailyLogTransactions(selectedLog?.id || null);

  const filteredLogs = useMemo(() => {
    if (!logs) return [];
    if (!searchQuery.trim()) return logs;
    const q = searchQuery.toLowerCase();
    return logs.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        (l.status && l.status.toLowerCase().includes(q))
    );
  }, [logs, searchQuery]);

  const openLogs = useMemo(() => filteredLogs.filter((l) => l.status === "open"), [filteredLogs]);
  const closedLogs = useMemo(() => filteredLogs.filter((l) => l.status === "closed"), [filteredLogs]);

  const handleOpenDetails = (log: DailyLog) => {
    setSelectedLog(log);
    setShowDetails(true);
  };

  const handleOpenEdit = (log: DailyLog) => {
    setSelectedLog(log);
    setEditName(log.name);
    setEditStartingCash(log.startingCash ? String(log.startingCash) : "");
    setShowEdit(true);
  };

  const handleSaveEdit = async () => {
    if (!selectedLog) return;
    if (!editName.trim()) {
      Alert.alert("Error", "Daily log name cannot be empty.");
      return;
    }
    setIsSavingEdit(true);
    try {
      await apiClient.patch(`/v1/daily-logs/${selectedLog.id}`, {
        name: editName,
        startingCash: editStartingCash ? parseFloat(editStartingCash) : 0,
      });
      await queryClient.invalidateQueries({ queryKey: ["daily-logs", "list", userId] });
      await queryClient.invalidateQueries({ queryKey: ["daily-logs", "active", userId] });
      refetch();
      setShowEdit(false);
      Alert.alert("Success", "Daily log updated.");
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Failed to update daily log.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleCloseDailyLog = async () => {
    if (!selectedLog) return;
    setIsClosingLog(true);
    try {
      await apiClient.patch(`/v1/daily-logs/${selectedLog.id}/close`);
      track("show_closed");
      await queryClient.invalidateQueries({ queryKey: ["daily-logs", "list", userId] });
      await queryClient.invalidateQueries({ queryKey: ["daily-logs", "active", userId] });
      refetch();
      
      const updatedLog = {
        ...selectedLog,
        status: "closed" as const,
        closedAt: new Date().toISOString(),
      };
      setSelectedLog(updatedLog);
      
      Alert.alert("Success", "Daily log closed successfully.");
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Failed to close daily log.");
    } finally {
      setIsClosingLog(false);
    }
  };

  const handleDeleteItem = (itemId: string, type: "buy" | "sell" | "trade" | "expense") => {
    Alert.alert(
      "Delete Entry",
      "Are you sure you want to delete this entry? This will permanently remove it and automatically recalculate all daily log totals.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              if (type === "expense") {
                await apiClient.delete(`/v1/analytics/expenses/${itemId}`);
              } else {
                await apiClient.delete(`/v1/transactions/${itemId}`);
              }

              // Invalidate log metrics and transactions feed
              await queryClient.invalidateQueries({ queryKey: ["daily-logs", "list", userId] });
              await queryClient.invalidateQueries({ queryKey: ["daily-logs", "active", userId] });
              await queryClient.invalidateQueries({ queryKey: ["analytics", "daily", userId] });
              await queryClient.invalidateQueries({ queryKey: ["analytics", "report", "week", userId] });
              await queryClient.invalidateQueries({ queryKey: ["analytics", "report", "month", userId] });
              
              refetchTxs();
              refetch().then(({ data }) => {
                const refreshed = data?.find(d => d.id === selectedLog?.id);
                if (refreshed) setSelectedLog(refreshed);
              });

              Alert.alert("Deleted", "Entry deleted and daily stats updated.");
            } catch (err: any) {
              Alert.alert("Error", err.message || "Failed to delete item.");
            }
          }
        }
      ]
    );
  };


  const hasQuery = !!searchQuery.trim();

  return (
    <View style={{ flex: 1 }}>
      {/* Search */}
      <View style={[styles.searchContainer, searchFocused && { borderColor: COLORS.textSecondary }]}>
        <Ionicons name="search-outline" size={ICON_SIZE.md} color={COLORS.textMuted} style={styles.searchIcon} />
        <TextInput
          placeholder="Search logs by name or status"
          placeholderTextColor={COLORS.textMuted}
          selectionColor={COLORS.primaryText}
          value={searchQuery}
          onChangeText={setSearchQuery}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          style={styles.searchInput}
          accessibilityLabel="Search logs"
          returnKeyType="search"
        />
        {hasQuery && (
          <IconButton
            icon="close-circle"
            label="Clear search"
            onPress={() => setSearchQuery("")}
            color={COLORS.textMuted}
            size={ICON_SIZE.md}
          />
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.logsListContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.textSecondary}
            colors={[COLORS.primary]}
          />
        }
      >
        {isLoading ? (
          <LogsSkeleton />
        ) : filteredLogs.length === 0 ? (
          hasQuery ? (
            <EmptyState
              icon="search-outline"
              title="No matching logs"
              message={`Nothing matches "${searchQuery.trim()}". Try a different name.`}
            />
          ) : (
            <EmptyState
              icon="calendar-outline"
              title="No daily logs yet"
              message="Open a log on Home when you start a show or selling day. Its totals will show up here."
            />
          )
        ) : (
          <>
            {openLogs.length > 0 && (
              <>
                <SectionLabel>{`Open (${openLogs.length})`}</SectionLabel>
                <FadeInView style={styles.group}>
                  {openLogs.map((log, i) => (
                    <LogRow
                      key={log.id}
                      log={log}
                      last={i === openLogs.length - 1}
                      onPress={() => handleOpenDetails(log)}
                    />
                  ))}
                </FadeInView>
              </>
            )}

            {closedLogs.length > 0 && (
              <>
                <SectionLabel>
                  {`Closed (${closedLogs.length})`}
                </SectionLabel>
                <FadeInView style={styles.group} delay={openLogs.length > 0 ? 60 : 0}>
                  {closedLogs.map((log, i) => (
                    <LogRow
                      key={log.id}
                      log={log}
                      last={i === closedLogs.length - 1}
                      onPress={() => handleOpenDetails(log)}
                    />
                  ))}
                </FadeInView>
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* Log details */}
      <Modal visible={showDetails} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowDetails(false)}>
        <SafeAreaView style={styles.modalContainer} edges={["top", "left", "right"]}>
          {selectedLog && (
            <>
              <ScreenHeader
                title={selectedLog.name}
                leading="close"
                onLeadingPress={() => setShowDetails(false)}
                trailing={
                  <Tappable style={styles.headerTextBtn} onPress={() => handleOpenEdit(selectedLog)}>
                    <Text style={styles.headerTextBtnLabel}>Edit</Text>
                  </Tappable>
                }
              />

              <ScrollView
                contentContainerStyle={[styles.modalScroll, { paddingBottom: 40 + insets.bottom }]}
                showsVerticalScrollIndicator={false}
              >
                {/* Meta */}
                <View style={styles.group}>
                  <View style={[styles.metaRow, styles.rowDivider]}>
                    <Text style={styles.metaLabel}>Status</Text>
                    <StatusPill status={selectedLog.status} />
                  </View>
                  <View style={[styles.metaRow, (selectedLog.closedAt || selectedLog.updatedAfterClosing) && styles.rowDivider]}>
                    <Text style={styles.metaLabel}>Opened</Text>
                    <Text style={styles.metaValue}>{fmtDate(selectedLog.createdAt)}</Text>
                  </View>
                  {selectedLog.closedAt && (
                    <View style={[styles.metaRow, selectedLog.updatedAfterClosing && styles.rowDivider]}>
                      <Text style={styles.metaLabel}>Closed</Text>
                      <Text style={styles.metaValue}>{fmtDate(selectedLog.closedAt)}</Text>
                    </View>
                  )}
                  {selectedLog.updatedAfterClosing && (
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Edited after closing</Text>
                      <Text style={[styles.metaValue, { color: COLORS.warning }]}>Yes</Text>
                    </View>
                  )}
                </View>

                {/* Financial summary */}
                <SectionLabel>Summary</SectionLabel>
                <View style={styles.financialStatsGrid}>
                  {[
                    { label: "Starting cash", value: formatMoney(selectedLog.startingCash) },
                    { label: "Revenue", value: formatMoney(selectedLog.stats.revenue) },
                    { label: "Purchases", value: formatMoney(selectedLog.stats.purchases) },
                    { label: "Cost of cards sold", value: formatMoney(selectedLog.stats.costOfCardsSold) },
                    { label: "Expenses", value: formatMoney(selectedLog.stats.expenses) },
                    { label: "Net profit", value: formatMoney(selectedLog.stats.profit), highlight: true },
                    { label: "Margin", value: formatPercent(selectedLog.stats.profitMargin, false) },
                    { label: "Expected end cash", value: formatMoney(selectedLog.stats.expectedEndingCash) },
                  ].map((s) => (
                    <View key={s.label} style={styles.modalStatCard}>
                      <Text style={styles.modalStatLabel} numberOfLines={1}>{s.label}</Text>
                      <Text
                        style={[
                          styles.modalStatValue,
                          s.highlight && { color: toNum(selectedLog.stats.profit) >= 0 ? COLORS.success : COLORS.dangerText },
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                      >
                        {s.value}
                      </Text>
                    </View>
                  ))}
                </View>

                {/* Activity counters */}
                <SectionLabel>Activity</SectionLabel>
                <View style={styles.countersRow}>
                  {[
                    { label: "Bought", value: selectedLog.stats.cardsBought },
                    { label: "Sold", value: selectedLog.stats.cardsSold },
                    { label: "Trades", value: selectedLog.stats.trades },
                  ].map((c) => (
                    <View key={c.label} style={styles.counter}>
                      <Text style={styles.counterValue}>{c.value}</Text>
                      <Text style={styles.counterLabel}>{c.label}</Text>
                    </View>
                  ))}
                </View>

                {/* Transactions */}
                <SectionLabel>Transactions</SectionLabel>
                {logTransactions.length === 0 ? (
                  <View style={styles.group}>
                    <Text style={styles.emptyInline}>No entries in this log yet.</Text>
                  </View>
                ) : (
                  <View style={styles.group}>
                    {logTransactions.map((tx: any, idx: number) => {
                      const isExpense = tx.type === "expense";
                      const isSell = tx.type === "sell";
                      const isTrade = tx.type === "trade";
                      const isBuy = tx.type === "buy";

                      const amtColor = isExpense
                        ? COLORS.dangerText
                        : isSell
                        ? COLORS.success
                        : isTrade
                        ? COLORS.success
                        : COLORS.text;

                      const sign = isExpense ? "-" : isSell ? "+" : isBuy ? "-" : "";

                      let formattedAmountStr = `${sign}${formatMoney(tx.amount)}`;
                      if (isTrade) {
                        const num = parseFloat(String(tx.amount || 0));
                        if (num > 0) formattedAmountStr = `+${formatMoney(num)}`;
                        else if (num < 0) formattedAmountStr = `-${formatMoney(Math.abs(num))}`;
                        else formattedAmountStr = "Even trade";
                      }

                      const pill = isBuy
                        ? { bg: "rgba(37,99,235,0.16)", fg: COLORS.primaryText }
                        : isSell
                        ? { bg: "rgba(232,0,28,0.14)", fg: COLORS.dangerText }
                        : { bg: COLORS.surfaceRaised, fg: COLORS.textSecondary };

                      return (
                        <View
                          key={tx.id}
                          style={[styles.txRow, idx < logTransactions.length - 1 && styles.rowDivider]}
                        >
                          <View style={{ flex: 1, gap: 4 }}>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                              <View style={[styles.pill, { backgroundColor: pill.bg, borderColor: "transparent" }]}>
                                <Text style={[styles.pillText, { color: pill.fg }]}>
                                  {isTrade ? "Trade" : String(tx.type)}
                                </Text>
                              </View>
                              <Text style={styles.logMeta}>{fmtTime(tx.time)}</Text>
                            </View>
                            <Text style={styles.txTitle} numberOfLines={1}>
                              {tx.description || (isTrade ? "Trade" : "Transaction")}
                            </Text>
                          </View>
                          <Text style={[styles.txAmount, { color: amtColor }]}>{formattedAmountStr}</Text>
                          <IconButton
                            icon="create-outline"
                            label="Edit entry"
                            size={ICON_SIZE.md}
                            color={COLORS.textSecondary}
                            onPress={() =>
                              setEditingTx({
                                id: tx.id,
                                type: tx.type,
                                playerName: tx.description,
                                amount: tx.amount,
                                paymentMethod: tx.paymentMethod,
                                channel: tx.channel,
                              })
                            }
                          />
                          <IconButton
                            icon="trash-outline"
                            label="Delete entry"
                            size={ICON_SIZE.md}
                            color={COLORS.textMuted}
                            onPress={() => handleDeleteItem(tx.id, tx.type)}
                          />
                        </View>
                      );
                    })}
                  </View>
                )}

                {selectedLog.status === "open" && (
                  <Button
                    label="Close Daily Log"
                    onPress={handleCloseDailyLog}
                    variant="destructive"
                    loading={isClosingLog}
                    style={{ marginTop: 32 }}
                  />
                )}
              </ScrollView>
            </>
          )}
        </SafeAreaView>
      </Modal>

      {/* Edit log details */}
      <Modal visible={showEdit} transparent animationType="fade" onRequestClose={() => setShowEdit(false)}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable
            style={styles.editBackdrop}
            onPress={() => setShowEdit(false)}
            accessibilityLabel="Close"
            accessibilityRole="button"
          >
            <Pressable style={styles.editModalCard} onPress={() => {}} accessible={false}>
              <Text style={styles.editTitle}>Edit log</Text>

              <Text style={styles.fieldLabel}>Name</Text>
              <TextInput
                value={editName}
                onChangeText={setEditName}
                placeholder="e.g. Dallas Card Show"
                placeholderTextColor={COLORS.textMuted}
                selectionColor={COLORS.primaryText}
                style={styles.editInput}
                accessibilityLabel="Log name"
              />

              <Text style={[styles.fieldLabel, { marginTop: 16 }]}>Starting cash</Text>
              <TextInput
                value={editStartingCash}
                onChangeText={setEditStartingCash}
                placeholder="e.g. 500"
                placeholderTextColor={COLORS.textMuted}
                selectionColor={COLORS.primaryText}
                keyboardType="numeric"
                style={styles.editInput}
                accessibilityLabel="Starting cash"
              />

              <View style={styles.editActions}>
                <Button
                  label="Cancel"
                  variant="secondary"
                  onPress={() => setShowEdit(false)}
                  style={{ flex: 1 }}
                />
                <Button
                  label="Save"
                  onPress={handleSaveEdit}
                  variant="primary"
                  loading={isSavingEdit}
                  style={{ flex: 1 }}
                />
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
      <EditTransactionModal
        visible={!!editingTx}
        transaction={editingTx}
        onClose={() => setEditingTx(null)}
        onSuccess={() => {
          refetchTxs();
          refetch();
        }}
      />
    </View>
  );
}

// ─── Screen ───

const TOP_TABS: { key: TopTab; label: string }[] = [
  { key: "performance", label: "Performance" },
  { key: "logs", label: "Daily logs" },
];

const PERIODS: { key: Period; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "week", label: "7 days" },
  { key: "month", label: "30 days" },
  { key: "ytd", label: "YTD" },
];

function ReportsScreen() {
  const [topTab, setTopTab] = useState<TopTab>("performance");
  const [period, setPeriod] = useState<Period>("today");
  // Home's "Last 7 days" card opens this tab on a given period. `at` changes on
  // every tap, so the period is applied again even if the tab was already open.
  const params = useLocalSearchParams<{ period?: string; at?: string }>();
  useEffect(() => {
    const requested = PERIODS.find((p) => p.key === params.period)?.key;
    if (requested) {
      setTopTab("performance");
      setPeriod(requested);
    }
  }, [params.period, params.at]);
  useRefetchDashboardOnFocus();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={["top", "left", "right"]}>
      <ScreenHeader
        size="large"
        title="Reports"
        subtitle={topTab === "performance" ? "Profit, sales and costs" : "Every show and selling day"}
      />

      <Segmented options={TOP_TABS} value={topTab} onChange={setTopTab} style={styles.topSegment} />

      {topTab === "performance" && (
        <Segmented options={PERIODS} value={period} onChange={setPeriod} style={styles.periodSegment} />
      )}

      {topTab === "performance" ? <PerformanceTab period={period} /> : <DailyLogsTab />}
    </SafeAreaView>
  );
}

export default ReportsScreen;

const styles = StyleSheet.create({
  // Segmented controls
  segment: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  segmentBtn: {
    flex: 1,
    height: 36,
    borderRadius: RADIUS.sm,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  segmentBtnActive: {
    backgroundColor: COLORS.surfaceRaised,
  },
  segmentText: {
    ...TYPE.subhead,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  segmentTextActive: {
    color: COLORS.text,
  },
  topSegment: {
    marginHorizontal: 20,
  },
  periodSegment: {
    marginHorizontal: 20,
    marginTop: 12,
  },

  // Shared text
  overline: {
    ...TYPE.overline,
    color: COLORS.textMuted,
  },

  // Performance
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: FLOATING_CLEARANCE,
  },
  hero: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 16,
    marginBottom: 12,
  },
  heroValue: {
    ...TYPE.display,
    ...TYPE.tabular,
    marginTop: 6,
  },
  heroCaption: {
    ...TYPE.footnote,
    ...TYPE.tabular,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
  },
  tile: {
    width: "48.3%",
  },
  tileWide: {
    width: "100%",
  },
  tileInner: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    minHeight: 84,
  },
  tileValue: {
    ...TYPE.title3,
    ...TYPE.tabular,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "700",
    color: COLORS.text,
    marginTop: 6,
  },
  tileCaption: {
    ...TYPE.caption,
    color: COLORS.textMuted,
    marginTop: 2,
  },

  // Daily logs list
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    marginHorizontal: 20,
    marginTop: 12,
    paddingLeft: 14,
    paddingRight: 2,
    height: 48,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: "100%",
    color: COLORS.text,
    fontSize: 16,
    paddingVertical: 0,
  },
  logsListContainer: {
    paddingHorizontal: 20,
    paddingBottom: FLOATING_CLEARANCE,
    paddingTop: 0,
  },
  group: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  logRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 68,
    gap: 12,
  },
  logTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  logName: {
    ...TYPE.headline,
    color: COLORS.text,
    flexShrink: 1,
  },
  logMeta: {
    ...TYPE.caption,
    color: COLORS.textMuted,
  },
  logProfit: {
    ...TYPE.headline,
    ...TYPE.tabular,
  },
  pill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
    borderWidth: 1,
  },
  pillOpen: {
    backgroundColor: "rgba(34,197,94,0.12)",
    borderColor: "rgba(34,197,94,0.35)",
  },
  pillNeutral: {
    backgroundColor: COLORS.surfaceRaised,
    borderColor: COLORS.border,
  },
  pillWarning: {
    backgroundColor: "rgba(251,191,36,0.12)",
    borderColor: "rgba(251,191,36,0.35)",
  },
  pillText: {
    fontSize: 12,
    lineHeight: 14,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },

  // Details sheet
  modalContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  headerTextBtn: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTextBtnLabel: {
    ...TYPE.headline,
    color: COLORS.primaryText,
  },
  modalScroll: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    minHeight: 48,
    gap: 12,
  },
  metaLabel: {
    ...TYPE.subhead,
    color: COLORS.textSecondary,
  },
  metaValue: {
    ...TYPE.subhead,
    ...TYPE.tabular,
    color: COLORS.text,
    flexShrink: 1,
    textAlign: "right",
  },
  financialStatsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 8,
  },
  modalStatCard: {
    width: "48.8%",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  modalStatLabel: {
    ...TYPE.caption,
    color: COLORS.textMuted,
  },
  modalStatValue: {
    ...TYPE.headline,
    ...TYPE.tabular,
    color: COLORS.text,
    marginTop: 4,
  },
  countersRow: {
    flexDirection: "row",
    gap: 8,
  },
  counter: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 12,
    alignItems: "center",
  },
  counterValue: {
    ...TYPE.title3,
    ...TYPE.tabular,
    color: COLORS.text,
  },
  counterLabel: {
    ...TYPE.caption,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  emptyInline: {
    ...TYPE.subhead,
    color: COLORS.textMuted,
    textAlign: "center",
    paddingVertical: 20,
  },
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 16,
    paddingRight: 4,
    paddingVertical: 10,
    gap: 4,
  },
  txTitle: {
    ...TYPE.subhead,
    fontWeight: "600",
    color: COLORS.text,
  },
  txAmount: {
    ...TYPE.subhead,
    ...TYPE.tabular,
    fontWeight: "600",
    marginLeft: 8,
  },

  // Edit log dialog
  editBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  editModalCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
  },
  editTitle: {
    ...TYPE.title3,
    color: COLORS.text,
    marginBottom: 16,
  },
  fieldLabel: {
    ...TYPE.overline,
    color: COLORS.textMuted,
    marginBottom: 8,
  },
  editInput: {
    backgroundColor: COLORS.surfaceRaised,
    color: COLORS.text,
    height: 48,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 0,
    fontSize: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  editActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 24,
  },
});
