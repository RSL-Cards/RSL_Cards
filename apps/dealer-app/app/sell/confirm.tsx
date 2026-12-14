import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Animated,
  ScrollView,
  AccessibilityInfo,
} from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { useDealTabStore } from "../../src/stores/dealTabStore";
import { useAuthStore } from "../../src/stores/authStore";
import { apiClient } from "../../src/lib/apiClient";
import { ENDPOINTS } from "../../src/config/api";
import Toast from "react-native-toast-message";
import NetInfo from "@react-native-community/netinfo";
import { useSyncStore } from "../../src/stores/syncStore";
import { CustomAlertModal } from "../../src/components/ui/CustomAlertModal";
import { recordCompletedDealAndMaybeAskForReview } from "../../src/lib/reviewPrompt";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { CardThumb } from "../../src/components/ui/CardThumb";
import { GradeBadge } from "../../src/components/ui/GradeBadge";
import { FadeInView } from "../../src/components/ui/FadeInView";
import { Button } from "../../src/components/ui/Button";
import { haptics } from "../../src/lib/haptics";
import { track } from "../../src/lib/analytics";
import { rememberLastPayment } from "../../src/lib/lastPayment";
import { useReducedMotion } from "../../src/lib/useReducedMotion";
import { formatMoney, formatPercent, formatSignedMoney } from "../../src/utils/format";
import { formatChannelName, formatPaymentMethodName } from "../../src/constants/transactionOptions";

import { COLORS, ICON_SIZE, MOTION, RADIUS, TYPE } from "../../src/constants/theme";

const STEP = 4;
const TOTAL_STEPS = 4;

type IconName = keyof typeof Ionicons.glyphMap;

const PAYMENT_ICON_MAP: Record<string, IconName> = {
  cash: "cash-outline",
  venmo: "wallet-outline",
  zelle: "card-outline",
  paypal: "logo-paypal",
  cashapp: "logo-usd",
  card: "card-outline",
  trade: "swap-horizontal-outline",
  other: "card-outline",
};

/** "PSA 10", "BGS 9.5" or "Raw", preferring the explicit company/value fields. */
function gradeLabel(card: any, fallbackKey: string): string {
  const company = card?.grade_company ?? card?.gradeCompany;
  const value = card?.grade_value ?? card?.gradeValue;
  if (company && value && String(company).toUpperCase() !== "RAW") return `${company} ${value}`;
  return (fallbackKey ?? "RAW").replace(/_/g, " ");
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

function DetailRow({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Ionicons name={icon} size={ICON_SIZE.md} color={COLORS.textSecondary} />
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export default function SellConfirmScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const tabs = useDealTabStore((s) => s.tabs);
  const removeTab = useDealTabStore((s) => s.removeTab);
  const activeTab = tabs[tabs.length - 1];
  const card = activeTab?.cardData;

  const { useActiveDailyLog, useShowStatus } = require("../../src/hooks/useDashboard");
  const { data: activeLog } = useActiveDailyLog();
  const { askBeforeSaving } = useShowStatus();

  const sellPrice = activeTab?.price ?? 0;
  const costBasis = parseFloat(card?.cost_basis ?? card?.costBasis ?? "0");
  const paymentMethod = activeTab?.paymentMethod ?? null;
  const channel = activeTab?.channel ?? "card_show";
  const inventoryId = card?.id ?? null;
  const gradeKey = card?.grade_key ?? card?.gradeKey ?? "RAW";
  const playerName = card?.player_name ?? "Unknown Card";

  const profit = sellPrice - costBasis;
  const profitPct = costBasis > 0 ? Math.round((profit / costBasis) * 100) : 0;
  const isProfit = profit >= 0;

  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  // Every path that sets `confirmed` (online or saved offline) is a saved sell.
  useEffect(() => {
    if (!confirmed) return;
    track("deal_saved", { type: "sell", cards: 1 });
    rememberLastPayment("sell", userId, paymentMethod);
  }, [confirmed]);
  const [alertConfig, setAlertConfig] = useState<{
    visible: boolean;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    iconName?: any;
    variant?: "danger" | "warning" | "info";
    onConfirm: () => void;
    onCancel?: () => void;
  }>({ visible: false, title: "", message: "", onConfirm: () => {} });
  const fadeAnim = useState(new Animated.Value(0))[0];
  const scaleAnim = useState(new Animated.Value(0.5))[0];

  useEffect(() => {
    if (confirmed) {
      // One success moment: haptic, a spoken confirmation and the check springing in.
      haptics.success();
      AccessibilityInfo.announceForAccessibility("Sale recorded");
      if (reducedMotion) {
        fadeAnim.setValue(1);
        scaleAnim.setValue(1);
      } else {
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: MOTION.base,
            useNativeDriver: true,
          }),
          Animated.spring(scaleAnim, {
            toValue: 1,
            ...MOTION.spring,
            useNativeDriver: true,
          }),
        ]).start();
      }
      setTimeout(() => {
        if (activeTab?.id) removeTab(activeTab.id);
        router.replace("/(tabs)");
        // Back on the home screen after a finished sale: a good moment to ask for a rating.
        void recordCompletedDealAndMaybeAskForReview();
      }, 1800);
    }
  }, [confirmed]);

  const handleConfirmSale = async () => {
    if (!playerName || !sellPrice) return;

    if (askBeforeSaving) {
      haptics.warning();
      setAlertConfig({
        visible: true,
        title: "No show running",
        message: "This sale won't be part of a show. Save it anyway, or start a show first?",
        confirmText: "Save anyway",
        cancelText: "Start a show",
        iconName: "alert-circle-outline",
        variant: "warning",
        onConfirm: () => {
          setAlertConfig((prev) => ({ ...prev, visible: false }));
          processConfirmSale();
        },
        onCancel: () => {
          setAlertConfig((prev) => ({ ...prev, visible: false }));
          router.push("/(tabs)/");
        },
      });
    } else {
      processConfirmSale();
    }
  };

  const processConfirmSale = async () => {
    setSubmitting(true);

    const payload = {
      inventoryId,
      playerName,
      price: String(sellPrice),
      costBasis: String(costBasis),
      channel,
      paymentMethod,
      gradeKey,
      cardSnapshot: JSON.stringify(card),
      dailyLogId: activeLog?.id || null,
    };

    try {
      const state = await NetInfo.fetch();
      if (!state.isConnected) {
        useSyncStore.getState().addPendingTransaction("sell", payload);
        Toast.show({
          type: "info",
          text1: "Saved offline",
          text2: "This sale will sync when you're back online.",
        });
        setConfirmed(true);
        return;
      }

      await apiClient.post(ENDPOINTS.transactions.sell, payload);

      // Invalidate analytics & inventory caches so home screen updates
      if (userId) {
        queryClient.invalidateQueries({
          queryKey: ["analytics", "daily", userId],
        });
        queryClient.invalidateQueries({
          queryKey: ["analytics", "today-activity", userId],
        });
        queryClient.invalidateQueries({
          queryKey: ["inventory", userId],
        });
        queryClient.invalidateQueries({
          queryKey: ["daily-logs", "active", userId],
        });
      }

      setConfirmed(true);
    } catch (err: any) {
      console.error("[SELL CONFIRM] error:", err?.response?.data ?? err);
      const msg = err?.response?.data?.message ?? "Could not record sale. Try again.";
      if (!err.response || err.message?.includes("Network") || err.message?.includes("fetch")) {
        useSyncStore.getState().addPendingTransaction("sell", payload);
        Toast.show({
          type: "info",
          text1: "Saved offline",
          text2: "The connection dropped. This sale will sync when you're back online.",
        });
        setConfirmed(true);
      } else if (msg.includes("already been sold") || msg.includes("already sold")) {
        haptics.error();
        setAlertConfig({
          visible: true,
          title: "Card already sold",
          message: "This card was already sold from your inventory, on the web dashboard or another device.",
          confirmText: "OK",
          iconName: "trash-outline",
          variant: "danger",
          onConfirm: () => {
            setAlertConfig((prev) => ({ ...prev, visible: false }));
            if (activeTab?.id) removeTab(activeTab.id);
            router.replace("/(tabs)/inventory");
          },
        });
      } else {
        haptics.error();
        Toast.show({
          type: "error",
          text1: "Sale failed",
          text2: msg,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const profitColor = isProfit ? COLORS.success : COLORS.dangerText;

  // ── Success overlay ──
  if (confirmed) {
    return (
      <Animated.View style={[styles.successOverlay, { opacity: fadeAnim }]}>
        <Animated.View
          style={[styles.successCircle, { transform: [{ scale: scaleAnim }] }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Ionicons name="checkmark" size={48} color={COLORS.success} />
        </Animated.View>
        <FadeInView delay={80} style={{ alignItems: "center" }}>
          <Text style={styles.successTitle} accessibilityRole="header">
            Sale recorded
          </Text>
          <Text style={styles.successSub} numberOfLines={1}>
            {playerName} · {formatMoney(sellPrice)}
          </Text>
        </FadeInView>
        <FadeInView delay={160}>
          <View style={[styles.successProfitPill, isProfit ? styles.gainTint : styles.lossTint]}>
            <Text style={[styles.successProfitText, { color: profitColor }]}>
              {formatSignedMoney(profit)} {isProfit ? "profit" : "loss"} · {formatPercent(profitPct)}
            </Text>
          </View>
        </FadeInView>
      </Animated.View>
    );
  }

  // ── Main confirm screen ──
  const photo = activeTab?.capturedPhoto || card?.photos?.[0];
  const meta = [card?.year, card?.set_name].filter(Boolean).join(" · ");

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <ScreenHeader title="Sell" subtitle="Review" leading="back" />
      <StepProgress step={STEP} total={TOTAL_STEPS} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <FadeInView style={styles.summaryCard}>
          {/* Card */}
          <CardThumb uri={photo} width={88} />
          <Text style={styles.cardName} numberOfLines={2}>
            {playerName}
          </Text>
          {!!meta && <Text style={styles.cardMeta}>{meta}</Text>}
          <View style={{ marginTop: 8 }}>
            <GradeBadge grade={gradeLabel(card, gradeKey)} size="md" />
          </View>

          <View style={styles.divider} />

          {/* Price */}
          <Text style={styles.overline}>Sale price</Text>
          <Text style={styles.priceValue}>{formatMoney(sellPrice)}</Text>

          {/* Profit */}
          <View style={[styles.profitBox, isProfit ? styles.gainTint : styles.lossTint]}>
            <Text style={[styles.overline, { color: profitColor }]}>{isProfit ? "Profit" : "Loss"}</Text>
            <Text style={[styles.profitValue, { color: profitColor }]}>{formatSignedMoney(profit)}</Text>
            <Text style={[styles.profitPct, { color: profitColor }]}>{formatPercent(profitPct)} margin</Text>
          </View>

          {/* Details */}
          <View style={styles.details}>
            <DetailRow icon="pricetag-outline" label="Cost" value={formatMoney(costBasis)} />
            {paymentMethod && (
              <DetailRow
                icon={PAYMENT_ICON_MAP[paymentMethod] ?? PAYMENT_ICON_MAP.other}
                label="Payment"
                value={formatPaymentMethodName(paymentMethod)}
              />
            )}
            <DetailRow icon="location-outline" label="Channel" value={formatChannelName(channel)} />
          </View>
        </FadeInView>
      </ScrollView>

      {/* Sticky actions */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 8 }]}>
        <Button
          label="Confirm sale"
          variant="primary"
          loading={submitting}
          onPress={handleConfirmSale}
        />
        <Button label="Cancel" variant="ghost" onPress={() => router.back()} />
      </View>

      <CustomAlertModal
        visible={alertConfig.visible}
        title={alertConfig.title}
        message={alertConfig.message}
        confirmText={alertConfig.confirmText}
        cancelText={alertConfig.cancelText}
        iconName={alertConfig.iconName}
        variant={alertConfig.variant}
        onConfirm={alertConfig.onConfirm}
        onCancel={alertConfig.onCancel}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },

  progressWrap: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 12, gap: 6 },
  progressTrack: { height: 4, borderRadius: 2, backgroundColor: COLORS.surfaceRaised, overflow: "hidden" },
  progressFill: { height: 4, borderRadius: 2, backgroundColor: COLORS.brand },
  progressCaption: { ...TYPE.caption, ...TYPE.tabular, color: COLORS.textMuted },

  scrollContent: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 24 },

  summaryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
  },
  cardName: { ...TYPE.title3, color: COLORS.text, textAlign: "center", marginTop: 16 },
  cardMeta: { ...TYPE.footnote, color: COLORS.textMuted, textAlign: "center", marginTop: 2 },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.border,
    alignSelf: "stretch",
    marginVertical: 20,
  },
  overline: { ...TYPE.overline, color: COLORS.textMuted, marginBottom: 4 },
  priceValue: { ...TYPE.display, ...TYPE.tabular, color: COLORS.text, marginBottom: 16 },
  profitBox: {
    alignSelf: "stretch",
    alignItems: "center",
    borderRadius: RADIUS.md,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
  },
  gainTint: { backgroundColor: "rgba(34,197,94,0.12)", borderColor: "rgba(34,197,94,0.3)" },
  lossTint: { backgroundColor: "rgba(248,113,113,0.12)", borderColor: "rgba(248,113,113,0.3)" },
  profitValue: { ...TYPE.title1, ...TYPE.tabular },
  profitPct: { ...TYPE.subhead, ...TYPE.tabular, fontWeight: "600", marginTop: 2 },
  details: { alignSelf: "stretch", marginTop: 16 },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 44,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  detailLabel: { ...TYPE.subhead, color: COLORS.textMuted, flex: 1 },
  detailValue: { ...TYPE.subhead, ...TYPE.tabular, color: COLORS.text, fontWeight: "600", flexShrink: 1 },

  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 4,
    backgroundColor: COLORS.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },

  successOverlay: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  successCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "rgba(34,197,94,0.12)",
    borderWidth: 2,
    borderColor: COLORS.success,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  successTitle: { ...TYPE.title1, color: COLORS.text, textAlign: "center" },
  successSub: { ...TYPE.callout, color: COLORS.textSecondary, marginTop: 6, textAlign: "center" },
  successProfitPill: {
    marginTop: 20,
    borderRadius: RADIUS.full,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderWidth: 1,
  },
  successProfitText: { ...TYPE.headline, ...TYPE.tabular },
});
