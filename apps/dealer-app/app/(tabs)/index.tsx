import {
  View,
  Text,
  ScrollView,
  Image,
  Modal,
  TouchableWithoutFeedback,
  StyleSheet,
  TextInput,
  Alert,
  RefreshControl,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useState, useCallback, useEffect } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../src/lib/apiClient";

import { useDealTabStore } from "../../src/stores/dealTabStore";
import { useAuthStore } from "../../src/stores/authStore";
import {
  useTodayActivity,
  useRefetchDashboardOnFocus,
  useActiveDailyLog,
  useReport,
} from "../../src/hooks/useDashboard";
import { COLORS, SPACING, RADIUS, SHADOWS, TYPE, ICON_SIZE } from "../../src/constants/theme";
import { CustomAlertModal } from "../../src/components/ui/CustomAlertModal";
import { EditTransactionModal, TransactionToEdit } from "../../src/components/ui/EditTransactionModal";
import { Tappable } from "../../src/components/ui/Tappable";
import { IconButton } from "../../src/components/ui/IconButton";
import { SectionLabel } from "../../src/components/ui/SectionLabel";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { FadeInView } from "../../src/components/ui/FadeInView";
import { formatMoney, formatMoneyShort, formatSignedMoney } from "../../src/utils/format";
import { track } from "../../src/lib/analytics";
import { PRACTICE_CARD } from "../../src/constants/practice";

function greetingFor(date: Date): string {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function formatChannelName(channel?: string | null): string {
  if (!channel) return "";
  const c = channel.toLowerCase();
  switch (c) {
    case "card_show":
    case "in_person":
      return "In-Person / Show";
    case "ebay":
      return "eBay";
    case "myslabs":
      return "MySlabs";
    case "instagram":
    case "social":
      return "Instagram / Social";
    case "whatnot":
      return "WhatNot";
    case "facebook":
      return "Facebook";
    default:
      return channel.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
  }
}

function formatPaymentMethodName(pm?: string | null): string {
  if (!pm) return "";
  const p = pm.toLowerCase();
  switch (p) {
    case "cash":
      return "Cash";
    case "zelle":
      return "Zelle";
    case "venmo":
      return "Venmo";
    case "paypal":
      return "PayPal";
    case "stripe":
    case "stripe_card":
      return "Credit / Debit Card";
    case "cashapp":
      return "CashApp";
    case "wire":
    case "wire_other":
      return "Wire / Other";
    default:
      return pm.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
  }
}

function fmtActivityTime(dateVal: any): string {
  if (!dateVal) return "";
  try {
    let d: Date;
    if (dateVal instanceof Date) {
      d = dateVal;
    } else {
      let cleaned = String(dateVal).trim();
      if (cleaned.includes(" ") && !cleaned.includes("T")) {
        cleaned = cleaned.replace(" ", "T");
      }
      cleaned = cleaned.replace(/([+-]\d{2})$/, "$1:00");
      d = new Date(cleaned);
    }
    if (isNaN(d.getTime())) return String(dateVal);
    // Everything in this list is from today, so the time alone is enough.
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  } catch (e) {
    return String(dateVal);
  }
}

function fmtNotificationTime(raw?: number | string): string {
  if (!raw) return "";
  const d = new Date(raw);
  if (isNaN(d.getTime())) return "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return `${months[d.getMonth()]} ${d.getDate()} · ${time}`;
}

/** 15% tint of a token color, for icon circles behind a colored icon. */
const tint = (color: string) => `${color}26`;

const ACTIVITY_ICON: Record<
  string,
  { icon: keyof typeof Ionicons.glyphMap; color: string; bg: string; label: string }
> = {
  buy: { icon: "arrow-down", color: COLORS.primaryText, bg: tint(COLORS.primary), label: "Bought" },
  sell: { icon: "arrow-up", color: COLORS.success, bg: tint(COLORS.success), label: "Sold" },
  expense: { icon: "receipt-outline", color: COLORS.textMuted, bg: COLORS.surfaceRaised, label: "Expense" },
  trade: { icon: "swap-horizontal", color: COLORS.textSecondary, bg: COLORS.surfaceRaised, label: "Trade" },
};

const NOTIFICATION_ICON: Record<string, { icon: keyof typeof Ionicons.glyphMap; color: string }> = {
  sale: { icon: "cash-outline", color: COLORS.success },
  aging_alert: { icon: "time-outline", color: COLORS.warning },
  ai_narrative: { icon: "sparkles-outline", color: COLORS.primaryText },
  price_alert: { icon: "trending-up-outline", color: COLORS.primaryText },
  failed_sync: { icon: "alert-circle-outline", color: COLORS.dangerText },
};
const NOTIFICATION_FALLBACK = { icon: "notifications-outline" as const, color: COLORS.textSecondary };

import { useNotificationStore } from "../../src/stores/useNotificationStore";
import { Button } from "../../src/components/ui/Button";

/** Compact secondary button for the show card: 36 tall, with a 56pt hit area. */
function SmallButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Tappable onPress={onPress} haptic="press" pressScale={0.94} accessibilityLabel={label} style={styles.smallButton}>
      <Text style={styles.smallButtonText}>{label}</Text>
    </Tappable>
  );
}

/** Sample figures for a dealer who hasn't logged anything yet. Display only. */
const EXAMPLE_WEEK = {
  netProfit: "640",
  bought: 6,
  spent: "1850",
  sold: 4,
  revenue: "2640",
  expenses: "150",
};

const EXAMPLE_ACTIVITY: { type: "buy" | "sell"; title: string; meta: string; amount: number; profit?: number }[] = [
  { type: "sell", title: "2023 Prizm Victor Wembanyama", meta: "2:15 PM · In-Person / Show · Cash", amount: 180, profit: 60 },
  { type: "buy", title: "2018 Prizm Luka Doncic PSA 9", meta: "11:40 AM · In-Person / Show · Zelle", amount: 320 },
];

function ExampleBadge({ style }: { style?: object }) {
  return (
    <View style={[styles.exampleBadge, style]}>
      <Text style={styles.exampleBadgeText}>Example</Text>
    </View>
  );
}

function WeekSummary(props: {
  netProfit: string;
  bought: number;
  spent: string;
  sold: number;
  revenue: string;
  expenses: string;
  example?: boolean;
}) {
  const profit = parseFloat(props.netProfit || "0");
  return (
    <>
      <View style={styles.showTop}>
        <View style={{ flex: 1 }}>
          <View style={styles.liveRow}>
            <Text style={styles.weekLabel}>Last 7 days</Text>
            {props.example && <ExampleBadge />}
          </View>
          <Text
            style={[styles.weekProfit, { color: profit >= 0 ? COLORS.success : COLORS.dangerText }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatSignedMoney(props.netProfit)}
          </Text>
          <Text style={styles.weekCaption}>Net profit after expenses</Text>
        </View>
        {!props.example && <Ionicons name="chevron-forward" size={ICON_SIZE.md} color={COLORS.textMuted} />}
      </View>
      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Bought · {props.bought}</Text>
          <Text style={styles.weekStatValue} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoneyShort(props.spent)}
          </Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Sold · {props.sold}</Text>
          <Text style={styles.weekStatValue} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoneyShort(props.revenue)}
          </Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Expenses</Text>
          <Text style={styles.weekStatValue} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoneyShort(props.expenses)}
          </Text>
        </View>
      </View>
    </>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const [showNotifications, setShowNotifications] = useState(false);
  const notifications = useNotificationStore((s) => s.notifications);
  const unreadCount = notifications.filter((n) => n.status !== 'read').length;
  const user = useAuthStore((s) => s.user);
  const initials = (user?.displayName ?? user?.email ?? "U")
    .split(" ")
    .map((w: string) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
  const tabs = useDealTabStore((s) => s.tabs);
  const removeTab = useDealTabStore((s) => s.removeTab);

  const { data: activeLog } = useActiveDailyLog();
  const { data: todayActivity } = useTodayActivity();
  const { data: weekReport } = useReport("week");
  useRefetchDashboardOnFocus();

  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  }, [queryClient]);

  const [editingTx, setEditingTx] = useState<TransactionToEdit | null>(null);
  const [showOpenLogModal, setShowOpenLogModal] = useState(false);
  const [logName, setLogName] = useState("");
  const [startingCash, setStartingCash] = useState("");
  const [isCreatingLog, setIsCreatingLog] = useState(false);
  const [showCloseLogModal, setShowCloseLogModal] = useState(false);
  const [isClosingLog, setIsClosingLog] = useState(false);
  const [alertInfo, setAlertInfo] = useState<{ title: string; message: string; type: 'error' | 'success' } | null>(null);

  const handleCreateLog = async () => {
    if (!logName) {
      setAlertInfo({ title: "Name the show", message: "Give this show a name so you can find it later.", type: "error" });
      return;
    }
    setIsCreatingLog(true);
    try {
      await apiClient.post("/v1/daily-logs/", {
        name: logName,
        startingCash: startingCash ? parseFloat(startingCash) : 0
      });
      track("show_started");
      await queryClient.invalidateQueries({ queryKey: ["daily-logs", "active", user?.id] });
      setShowOpenLogModal(false);
      setLogName("");
      setStartingCash("");
    } catch (e: any) {
      setAlertInfo({ title: "Couldn't start the show", message: e?.message || "Check your connection and try again.", type: "error" });
    } finally {
      setIsCreatingLog(false);
    }
  };

  const handleCloseLog = async () => {
    if (!activeLog) return;
    setIsClosingLog(true);
    try {
      await apiClient.patch(`/v1/daily-logs/${activeLog.id}/close`);
      track("show_closed");
      await queryClient.invalidateQueries({ queryKey: ["daily-logs", "active", user?.id] });
      setShowCloseLogModal(false);
      setAlertInfo({ title: "Show closed", message: "Today's totals are saved.", type: "success" });
    } catch (e: any) {
      setAlertInfo({ title: "Couldn't close the show", message: e?.message || "Check your connection and try again.", type: "error" });
    } finally {
      setIsClosingLog(false);
    }
  };

  const handleBuy = () => router.push("/buy/scan");
  const handlePracticeBuy = () => {
    track("practice_started");
    useDealTabStore.getState().addTab({ type: "buy", step: 2, cardData: PRACTICE_CARD, practice: true });
    router.push("/buy/comps");
  };
  const handleSell = () => router.push("/sell/scan");
  const handleExpense = () => router.push("/expense");
  const handleTrade = () => router.push("/trade");

  const profitValue = parseFloat(activeLog?.stats?.profit || "0");
  const weekHasActivity =
    !!weekReport &&
    (weekReport.cards_bought > 0 || weekReport.cards_sold > 0 || parseFloat(weekReport.expenses) > 0);
  const firstName = (user?.displayName ?? "").trim().split(" ")[0];
  // New = nothing this week, no cards held and nothing today. A dealer with
  // history just sees the normal empty states on a quiet day.
  const isNewDealer =
    !!weekReport &&
    !weekHasActivity &&
    parseFloat(weekReport.current_inventory_cost_basis || "0") === 0 &&
    !!todayActivity &&
    todayActivity.length === 0;

  useEffect(() => {
    if (isNewDealer) track("example_preview_seen");
  }, [isNewDealer]);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primaryText}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <Image
            source={require("../../assets/rslicon.jpeg")}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel="RSL Cards"
          />
          <View style={styles.headerActions}>
            <IconButton
              icon="notifications-outline"
              label="Notifications"
              badge={unreadCount}
              onPress={() => setShowNotifications(true)}
            />
            <Tappable
              onPress={() => router.push("/(tabs)/more")}
              pressScale={0.94}
              accessibilityLabel="Your account"
              style={styles.avatarHit}
            >
              <View style={styles.avatar}>
                {user?.photoUrl ? (
                  <Image source={{ uri: user.photoUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                ) : (
                  <Text style={styles.avatarText}>{initials}</Text>
                )}
              </View>
            </Tappable>
          </View>
        </View>

        {/* Greeting */}
        <View style={styles.section}>
          <Text style={styles.greeting}>
            {greetingFor(new Date())}
            {firstName ? `, ${firstName}` : ""}
          </Text>
        </View>

        {/* Show status */}
        <View style={styles.section}>
          <View style={styles.showCard}>
            {activeLog ? (
              <>
                <View style={styles.showTop}>
                  <View style={{ flex: 1, paddingRight: SPACING.md }}>
                    <View style={styles.liveRow}>
                      <View style={[styles.liveDot, { backgroundColor: COLORS.success }]} />
                      <Text style={[styles.liveText, { color: COLORS.success }]}>Live</Text>
                    </View>
                    <Text style={styles.showName} numberOfLines={1}>
                      {activeLog.name}
                    </Text>
                  </View>
                  <SmallButton label="Close show" onPress={() => setShowCloseLogModal(true)} />
                </View>

                <View style={styles.statsRow}>
                  <View style={styles.stat}>
                    <Text style={styles.statLabel}>Money in</Text>
                    <Text style={[styles.statValue, { color: COLORS.success }]} numberOfLines={1} adjustsFontSizeToFit>
                      {formatMoney(activeLog.stats?.moneyIn)}
                    </Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.stat}>
                    <Text style={styles.statLabel}>Money out</Text>
                    <Text style={[styles.statValue, { color: COLORS.dangerText }]} numberOfLines={1} adjustsFontSizeToFit>
                      {formatMoney(activeLog.stats?.moneyOut)}
                    </Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.stat}>
                    <Text style={styles.statLabel}>Profit</Text>
                    <Text
                      style={[styles.statValue, { color: profitValue >= 0 ? COLORS.success : COLORS.dangerText }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {formatMoney(activeLog.stats?.profit)}
                    </Text>
                  </View>
                </View>
              </>
            ) : (
              <View style={styles.showTop}>
                <View style={{ flex: 1, paddingRight: SPACING.md }}>
                  <View style={styles.liveRow}>
                    <View style={[styles.liveDot, { backgroundColor: COLORS.textMuted }]} />
                    <Text style={[styles.liveText, { color: COLORS.textMuted }]}>No show running</Text>
                  </View>
                  <Text style={styles.showHint}>Start one to track a show's money in and out.</Text>
                </View>
                <SmallButton label="Start show" onPress={() => setShowOpenLogModal(true)} />
              </View>
            )}
          </View>
        </View>

        {/* Buy / Sell */}
        <View style={[styles.section, { marginTop: SPACING.md }]}>
          <View style={styles.tileRow}>
            <Tappable
              onPress={handleBuy}
              haptic="press"
              accessibilityLabel="Buy a card"
              style={[styles.tile, { backgroundColor: COLORS.primary }]}
            >
              <View style={styles.tileIcon}>
                <Ionicons name="cart-outline" size={ICON_SIZE.lg} color={COLORS.white} />
              </View>
              <View>
                <Text style={styles.tileLabel}>Buy</Text>
                <Text style={styles.tileHint}>Scan a card</Text>
              </View>
            </Tappable>
            <Tappable
              onPress={handleSell}
              haptic="press"
              accessibilityLabel="Sell a card"
              style={[styles.tile, { backgroundColor: COLORS.brand }]}
            >
              <View style={styles.tileIcon}>
                <Ionicons name="pricetag-outline" size={ICON_SIZE.lg} color={COLORS.white} />
              </View>
              <View>
                <Text style={styles.tileLabel}>Sell</Text>
                <Text style={styles.tileHint}>Scan a card</Text>
              </View>
            </Tappable>
          </View>
          <Button
            label="Add expense"
            variant="secondary"
            onPress={handleExpense}
            icon="receipt-outline"
            iconPosition="left"
            style={{ width: "100%" }}
          />
        </View>

        {/* Last 7 days. A brand-new dealer sees a greyed example instead, so the
            card shows what it will do; nothing is saved and it goes away with the
            first real buy, sale or expense. */}
        {weekReport && (
          <View style={[styles.section, { marginTop: SPACING.md }]}>
            {isNewDealer ? (
              <>
                <Tappable
                  onPress={handleBuy}
                  accessibilityLabel="Example of your last 7 days. Log your first buy to see your real numbers"
                  style={styles.showCard}
                >
                  <View style={styles.example}>
                    <WeekSummary {...EXAMPLE_WEEK} example />
                  </View>
                  <Text style={styles.exampleHint}>Log your first buy or sale to see your real numbers.</Text>
                </Tappable>
                <Button
                  label="Try a practice buy"
                  variant="secondary"
                  icon="school-outline"
                  iconPosition="left"
                  onPress={handlePracticeBuy}
                  style={{ width: "100%", marginTop: SPACING.sm }}
                />
              </>
            ) : (
              <Tappable
                onPress={() =>
                  router.navigate({ pathname: "/(tabs)/reports", params: { period: "week", at: String(Date.now()) } })
                }
                accessibilityLabel={`Last 7 days: net profit ${formatMoney(weekReport.net_profit)}. Open reports`}
                style={styles.showCard}
              >
                {weekHasActivity ? (
                  <WeekSummary
                    netProfit={weekReport.net_profit}
                    bought={weekReport.cards_bought}
                    spent={weekReport.total_spent}
                    sold={weekReport.cards_sold}
                    revenue={weekReport.total_revenue}
                    expenses={weekReport.expenses}
                  />
                ) : (
                  <View style={styles.showTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.weekLabel}>Last 7 days</Text>
                      <Text style={styles.showHint}>No deals this week. Your totals show up here.</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={ICON_SIZE.md} color={COLORS.textMuted} />
                  </View>
                )}
              </Tappable>
            )}
          </View>
        )}

        {/* Active deals */}
        {tabs.length > 0 && (
          <View>
            <View style={styles.section}>
              <SectionLabel>Active deals</SectionLabel>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dealsRow}>
              {tabs.map((tab, i) => (
                <FadeInView key={tab.id} index={i}>
                  <Tappable
                    onPress={() => {
                      useDealTabStore.getState().setActiveTab(tab.id);
                      router.push(tab.type === "buy" ? "/buy/comps" : "/sell/price");
                    }}
                    accessibilityLabel={`Continue ${tab.type} deal for ${tab.cardData?.player_name || "card"}`}
                    style={styles.dealCard}
                  >
                    <Text style={styles.dealTitle} numberOfLines={1}>
                      {tab.cardData?.player_name || "Unknown card"}
                    </Text>
                    <Text style={styles.dealMeta}>
                      {tab.practice ? "Practice" : tab.type === "buy" ? "Buy" : "Sell"} · Step {tab.step} of 5
                    </Text>
                    <IconButton
                      icon="close"
                      label="Remove deal"
                      size={ICON_SIZE.sm}
                      color={COLORS.textMuted}
                      onPress={() => removeTab(tab.id)}
                      style={styles.dealClose}
                    />
                  </Tappable>
                </FadeInView>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Today's activity */}
        <View style={styles.section}>
          <SectionLabel action={isNewDealer ? <ExampleBadge /> : undefined}>Today's activity</SectionLabel>
          {todayActivity && todayActivity.length > 0 ? (
            <View style={styles.listCard}>
              {todayActivity.map((tx, i) => {
                const meta = ACTIVITY_ICON[tx.type] ?? ACTIVITY_ICON.expense;
                const isTradeText =
                  tx.type === "trade" &&
                  (tx.price.startsWith("+") || tx.price.startsWith("-") || tx.price === "Straight Trade");
                const amount = isTradeText ? tx.price : formatMoney(tx.price);
                const profit = tx.profit ? parseFloat(tx.profit) : null;
                const title = tx.playerName || (tx.type === "trade" ? "Trade" : "Activity");
                return (
                  <FadeInView key={tx.id} index={i}>
                    <Tappable
                      onPress={() => setEditingTx(tx as TransactionToEdit)}
                      pressScale={0.98}
                      hitSlop={0}
                      accessibilityLabel={`${meta.label}: ${title}, ${amount}`}
                      accessibilityHint="Opens this entry to edit it"
                      style={[styles.activityRow, i < todayActivity.length - 1 && styles.rowDivider]}
                    >
                      <View style={[styles.activityIcon, { backgroundColor: meta.bg }]}>
                        <Ionicons name={meta.icon} size={ICON_SIZE.md} color={meta.color} />
                      </View>
                      <View style={styles.activityBody}>
                        <Text style={styles.activityTitle} numberOfLines={1}>
                          {title}
                        </Text>
                        <Text style={styles.activityMeta}>
                          {[
                            fmtActivityTime(tx.time),
                            formatChannelName(tx.channel),
                            formatPaymentMethodName(tx.paymentMethod),
                            tx.type === "trade" ? "Trade" : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </Text>
                      </View>
                      <View style={styles.activityAmounts}>
                        <Text
                          style={[styles.activityAmount, tx.type === "trade" && { color: COLORS.success }]}
                          numberOfLines={1}
                        >
                          {amount}
                        </Text>
                        {profit !== null && !isNaN(profit) && (
                          <Text
                            style={[styles.activityProfit, { color: profit >= 0 ? COLORS.success : COLORS.dangerText }]}
                          >
                            {formatSignedMoney(profit, false)}
                          </Text>
                        )}
                      </View>
                    </Tappable>
                  </FadeInView>
                );
              })}
            </View>
          ) : isNewDealer ? (
            <View>
              <View style={[styles.listCard, styles.example]}>
                {EXAMPLE_ACTIVITY.map((row, i) => {
                  const meta = ACTIVITY_ICON[row.type];
                  return (
                    <View
                      key={row.title}
                      style={[styles.activityRow, i < EXAMPLE_ACTIVITY.length - 1 && styles.rowDivider]}
                    >
                      <View style={[styles.activityIcon, { backgroundColor: meta.bg }]}>
                        <Ionicons name={meta.icon} size={ICON_SIZE.md} color={meta.color} />
                      </View>
                      <View style={styles.activityBody}>
                        <Text style={styles.activityTitle} numberOfLines={1}>
                          {row.title}
                        </Text>
                        <Text style={styles.activityMeta}>{row.meta}</Text>
                      </View>
                      <View style={styles.activityAmounts}>
                        <Text style={styles.activityAmount}>{formatMoney(row.amount)}</Text>
                        {row.profit != null && (
                          <Text style={[styles.activityProfit, { color: COLORS.success }]}>
                            {formatSignedMoney(row.profit, false)}
                          </Text>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
              <Text style={styles.exampleHint}>
                Examples only. Your buys, sales, trades and expenses show up here as you log them.
              </Text>
            </View>
          ) : (
            <EmptyState
              icon="receipt-outline"
              title="Nothing recorded today"
              message="Buys, sales, trades and expenses show up here as you log them."
            />
          )}
        </View>
      </ScrollView>

      {/* Notifications preview */}
      <Modal visible={showNotifications} transparent={true} animationType="fade" onRequestClose={() => setShowNotifications(false)}>
        <TouchableWithoutFeedback onPress={() => setShowNotifications(false)}>
          <View style={styles.scrim}>
            <TouchableWithoutFeedback>
              <View style={styles.notifSheet}>
                <Text style={styles.sheetTitle}>Notifications</Text>
                {notifications.length === 0 ? (
                  <Text style={styles.sheetEmpty}>You're all caught up.</Text>
                ) : (
                  notifications.slice(0, 5).map((n, idx) => {
                    const cfg = NOTIFICATION_ICON[n.type] ?? NOTIFICATION_FALLBACK;
                    return (
                      <View key={n.id} style={[styles.notifRow, idx > 0 && styles.notifRowDivider]}>
                        <View style={[styles.notifIcon, { backgroundColor: tint(cfg.color) }]}>
                          <Ionicons name={cfg.icon} size={ICON_SIZE.md} color={cfg.color} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.notifTitle} numberOfLines={1}>
                            {n.title}
                          </Text>
                          <Text style={styles.notifBody} numberOfLines={2}>
                            {n.body || n.message}
                          </Text>
                          <Text style={styles.notifTime}>{fmtNotificationTime(n.createdAt || n.created_at)}</Text>
                        </View>
                      </View>
                    );
                  })
                )}
                <Tappable
                  style={styles.viewAll}
                  onPress={() => {
                    setShowNotifications(false);
                    router.push("/notifications");
                  }}
                >
                  <Text style={styles.viewAllText}>View all</Text>
                </Tappable>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Start show */}
      <Modal visible={showOpenLogModal} transparent={true} animationType="fade" onRequestClose={() => setShowOpenLogModal(false)}>
        <TouchableWithoutFeedback onPress={() => setShowOpenLogModal(false)}>
          <View style={[styles.scrim, styles.centered]}>
            <TouchableWithoutFeedback>
              <View style={styles.dialog}>
                <Text style={styles.dialogTitle}>Start a show</Text>
                <Text style={styles.dialogText}>Everything you buy, sell and spend is added to this show until you close it.</Text>

                <Text style={styles.fieldLabel}>Show name</Text>
                <TextInput
                  placeholder="Dallas Card Show, day 1"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                  value={logName}
                  onChangeText={setLogName}
                />

                <Text style={[styles.fieldLabel, { marginTop: SPACING.md }]}>Starting cash (optional)</Text>
                <TextInput
                  placeholder="500"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="numeric"
                  style={[styles.input, TYPE.tabular]}
                  value={startingCash}
                  onChangeText={setStartingCash}
                />

                <View style={styles.dialogActions}>
                  <Button
                    label="Cancel"
                    variant="secondary"
                    onPress={() => setShowOpenLogModal(false)}
                    style={{ flex: 1 }}
                  />
                  <Button
                    label="Start show"
                    variant="primary"
                    onPress={handleCreateLog}
                    loading={isCreatingLog}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Close show */}
      <Modal visible={showCloseLogModal} transparent={true} animationType="fade" onRequestClose={() => setShowCloseLogModal(false)}>
        <TouchableWithoutFeedback onPress={() => setShowCloseLogModal(false)}>
          <View style={[styles.scrim, styles.centered]}>
            <TouchableWithoutFeedback>
              <View style={styles.dialog}>
                <Text style={styles.dialogTitle}>Close this show?</Text>
                <Text style={styles.dialogText}>
                  Closing "{activeLog?.name}" saves today's totals. New activity won't be added to it.
                </Text>

                <View style={styles.dialogActions}>
                  <Button
                    label="Cancel"
                    variant="secondary"
                    onPress={() => setShowCloseLogModal(false)}
                    style={{ flex: 1 }}
                  />
                  <Button
                    label="Close show"
                    variant="destructive"
                    onPress={handleCloseLog}
                    loading={isClosingLog}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Result message */}
      <Modal visible={!!alertInfo} transparent={true} animationType="fade" onRequestClose={() => setAlertInfo(null)}>
        <TouchableWithoutFeedback onPress={() => setAlertInfo(null)}>
          <View style={[styles.scrim, styles.centered]}>
            <TouchableWithoutFeedback>
              <View style={[styles.dialog, { alignItems: "center" }]}>
                <View
                  style={[
                    styles.alertIcon,
                    { backgroundColor: tint(alertInfo?.type === "success" ? COLORS.success : COLORS.dangerText) },
                  ]}
                >
                  <Ionicons
                    name={alertInfo?.type === "success" ? "checkmark" : "alert-circle-outline"}
                    size={ICON_SIZE.lg}
                    color={alertInfo?.type === "success" ? COLORS.success : COLORS.dangerText}
                  />
                </View>

                <Text style={[styles.dialogTitle, { textAlign: "center" }]}>{alertInfo?.title}</Text>
                <Text style={[styles.dialogText, { textAlign: "center" }]}>{alertInfo?.message}</Text>

                <Button
                  label="OK"
                  variant="secondary"
                  onPress={() => setAlertInfo(null)}
                  style={{ width: "100%", marginTop: SPACING.sm }}
                />
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      <EditTransactionModal
        visible={!!editingTx}
        transaction={editingTx}
        onClose={() => setEditingTx(null)}
      />

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  // Leaves room for the floating "Ask RSL" button above the tab bar.
  scrollContent: { paddingBottom: 140 },
  section: { paddingHorizontal: 20 },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 20,
    paddingRight: 12,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  logo: { width: 40, height: 40, borderRadius: RADIUS.sm },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 4 },
  avatarHit: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarText: { ...TYPE.subhead, fontWeight: "600", color: COLORS.text },

  // Show status card
  showCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  showTop: { flexDirection: "row", alignItems: "center" },
  liveRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  liveDot: { width: 8, height: 8, borderRadius: 4 },
  liveText: { ...TYPE.caption, fontWeight: "600" },
  showName: { ...TYPE.headline, color: COLORS.text, marginTop: 2 },
  showHint: { ...TYPE.footnote, color: COLORS.textMuted, marginTop: 4 },
  smallButton: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  smallButtonText: { ...TYPE.subhead, fontWeight: "600", color: COLORS.text },
  statsRow: {
    flexDirection: "row",
    alignItems: "stretch",
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  stat: { flex: 1 },
  statDivider: { width: 1, backgroundColor: COLORS.border, marginHorizontal: 12 },
  statLabel: { ...TYPE.caption, color: COLORS.textMuted },
  statValue: { ...TYPE.title3, ...TYPE.tabular, color: COLORS.text, marginTop: 2 },

  // Greeting + last 7 days
  greeting: { ...TYPE.title3, color: COLORS.text, marginBottom: SPACING.md },
  weekLabel: { ...TYPE.caption, fontWeight: "600", color: COLORS.textMuted },
  weekProfit: { ...TYPE.title1, ...TYPE.tabular, marginTop: 2 },
  weekCaption: { ...TYPE.footnote, color: COLORS.textMuted, marginTop: 2 },
  example: { opacity: 0.5 },
  exampleHint: { ...TYPE.footnote, color: COLORS.textSecondary, marginTop: SPACING.sm },
  exampleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  exampleBadgeText: { ...TYPE.caption, fontWeight: "600", color: COLORS.textSecondary },
  weekStatValue: { ...TYPE.callout, ...TYPE.tabular, fontWeight: "600", color: COLORS.text, marginTop: 2 },

  // Buy / Sell tiles
  tileRow: { flexDirection: "row", gap: 12, marginBottom: 12 },
  tile: {
    flex: 1,
    height: 132,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    justifyContent: "space-between",
  },
  tileIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  tileLabel: { ...TYPE.title2, color: COLORS.white },
  tileHint: { ...TYPE.footnote, color: "rgba(255,255,255,0.8)", marginTop: 2 },

  // Active deals
  dealsRow: { paddingHorizontal: 20, gap: 12 },
  dealCard: {
    width: 184,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 14,
    paddingLeft: SPACING.md,
    paddingRight: 40,
  },
  dealTitle: { ...TYPE.callout, fontWeight: "600", color: COLORS.text },
  dealMeta: { ...TYPE.footnote, color: COLORS.textMuted, marginTop: 2 },
  dealClose: { position: "absolute", top: 2, right: 2 },

  // Activity list
  listCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  activityRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 64,
    paddingVertical: 12,
    paddingHorizontal: SPACING.md,
    gap: 12,
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  activityIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  activityBody: { flex: 1 },
  activityTitle: { ...TYPE.callout, fontWeight: "600", color: COLORS.text },
  activityMeta: { ...TYPE.footnote, color: COLORS.textMuted, marginTop: 2 },
  activityAmounts: { alignItems: "flex-end", maxWidth: 140 },
  activityAmount: { ...TYPE.callout, ...TYPE.tabular, fontWeight: "600", color: COLORS.text },
  activityProfit: { ...TYPE.footnote, ...TYPE.tabular, fontWeight: "500", marginTop: 2 },

  // Modals
  scrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)" },
  centered: { justifyContent: "center", alignItems: "center" },
  notifSheet: {
    position: "absolute",
    top: 70,
    right: 20,
    width: 320,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    paddingTop: SPACING.md,
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.lg,
  },
  sheetTitle: { ...TYPE.headline, color: COLORS.text, marginBottom: 4 },
  sheetEmpty: { ...TYPE.subhead, color: COLORS.textMuted, paddingVertical: 12 },
  notifRow: { flexDirection: "row", gap: 12, paddingVertical: 12 },
  notifRowDivider: { borderTopWidth: 1, borderTopColor: COLORS.border },
  notifIcon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  notifTitle: { ...TYPE.subhead, fontWeight: "600", color: COLORS.text },
  notifBody: { ...TYPE.footnote, color: COLORS.textSecondary, marginTop: 2 },
  notifTime: { ...TYPE.caption, color: COLORS.textMuted, marginTop: 4 },
  viewAll: {
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  viewAllText: { ...TYPE.subhead, fontWeight: "600", color: COLORS.primaryText },
  dialog: {
    width: "85%",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.lg,
  },
  dialogTitle: { ...TYPE.title3, color: COLORS.text, marginBottom: 6 },
  dialogText: { ...TYPE.subhead, color: COLORS.textSecondary, marginBottom: SPACING.lg },
  dialogActions: { flexDirection: "row", gap: 12, marginTop: SPACING.lg },
  fieldLabel: { ...TYPE.footnote, fontWeight: "600", color: COLORS.textSecondary, marginBottom: 6 },
  input: {
    height: 48,
    backgroundColor: COLORS.background,
    color: COLORS.text,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...TYPE.body,
  },
  alertIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: SPACING.md,
  },
});
