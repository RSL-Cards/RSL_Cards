import { SafeAreaView } from "react-native-safe-area-context";
import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "../../src/stores/authStore";
import { View, Text, StyleSheet, Animated, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useDealTabStore } from "../../src/stores/dealTabStore";
import { useAddToInventory } from "../../src/hooks/useCardScan";
import { apiClient } from "../../src/lib/apiClient";
import { ENDPOINTS } from "../../src/config/api";
import * as FileSystem from "expo-file-system/legacy";
import { useActiveDailyLog, useShowStatus } from "../../src/hooks/useDashboard";
import NetInfo from "@react-native-community/netinfo";
import { useSyncStore } from "../../src/stores/syncStore";
import Toast from "react-native-toast-message";
import { CustomAlertModal } from "../../src/components/ui/CustomAlertModal";
import { recordCompletedDealAndMaybeAskForReview } from "../../src/lib/reviewPrompt";

import { Button } from "../../src/components/ui/Button";
import { Tappable } from "../../src/components/ui/Tappable";
import { CardThumb } from "../../src/components/ui/CardThumb";
import { GradeBadge } from "../../src/components/ui/GradeBadge";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { COLORS, ICON_SIZE, MOTION, RADIUS, TYPE } from "../../src/constants/theme";
import { formatMoney } from "../../src/utils/format";
import { haptics } from "../../src/lib/haptics";
import { track } from "../../src/lib/analytics";
import { rememberLastPayment } from "../../src/lib/lastPayment";
import { useReducedMotion } from "../../src/lib/useReducedMotion";
import { getChannelInfo, getPaymentMethodInfo } from "../../src/constants/transactionOptions";
import { BuyFooter, BuyStepHeader } from "./_layout";

/** Deal tiers used for the saved dealRating; shown as a tinted pill. */
function dealDisplay(pct: number): { label: string; icon: keyof typeof Ionicons.glyphMap; color: string } {
  if (pct <= 75) return { label: "Good deal", icon: "checkmark-circle-outline", color: COLORS.success };
  if (pct <= 90) return { label: "Fair price", icon: "swap-horizontal-outline", color: COLORS.textSecondary };
  return { label: "Overpaying", icon: "alert-circle-outline", color: COLORS.warning };
}

/** Small round badge with the payment method's or channel's icon in its own color. */
function OptionBadge({ icon, color }: { icon: string; color: string }) {
  return (
    <View style={[styles.optionBadge, { backgroundColor: `${color}1F` }]}>
      <Ionicons name={icon as any} size={ICON_SIZE.sm} color={color} />
    </View>
  );
}

async function uploadCardPhoto(inventoryId: string, base64Data: string) {
  try {
    const filename = `${inventoryId}_captured.jpg`;
    const tempUri = `${FileSystem.documentDirectory}${filename}`;
    await FileSystem.writeAsStringAsync(tempUri, base64Data, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const formData = new FormData();
    formData.append("photo", {
      uri: tempUri,
      name: filename,
      type: "image/jpeg",
    } as any);

    await apiClient.post(`/v1/inventory/${inventoryId}/photo`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  } catch (err) {
    console.error("Photo upload failed:", err);
  }
}

export default function BuyConfirmScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const tabs = useDealTabStore((s) => s.tabs);
  const removeTab = useDealTabStore((s) => s.removeTab);
  const { data: activeLog } = useActiveDailyLog();
  const { askBeforeSaving } = useShowStatus();

  const activeTab = tabs[tabs.length - 1];
  const card = activeTab?.cardData;
  const price = activeTab?.price;
  const channel = activeTab?.channel || "card_show";
  const paymentMethod = activeTab?.paymentMethod;
  const capturedPhoto = activeTab?.capturedPhoto;
  const isPractice = !!activeTab?.practice;

  const [confirmed, setConfirmed] = useState(false);
  // Every path that sets `confirmed` (online or saved offline) is a saved buy,
  // except a practice run, which saves nothing.
  useEffect(() => {
    if (!confirmed) return;
    if (isPractice) {
      track("practice_completed");
      return;
    }
    track("deal_saved", { type: "buy", cards: 1 });
    rememberLastPayment("buy", userId, paymentMethod);
  }, [confirmed]);
  const [isSaving, setIsSaving] = useState(false);
  const [showLogAlert, setShowLogAlert] = useState(false);
  const fadeAnim = useState(() => new Animated.Value(0))[0];
  const checkScale = useRef(new Animated.Value(0.4)).current;
  const reducedMotion = useReducedMotion();

  const { mutate: addToInventory, isPending } = useAddToInventory();

  useEffect(() => {
    if (confirmed) {
      haptics.success();
      if (reducedMotion) {
        checkScale.setValue(1);
      } else {
        Animated.spring(checkScale, {
          toValue: 1,
          ...MOTION.spring,
          useNativeDriver: true,
        }).start();
      }
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: reducedMotion ? 0 : MOTION.slow,
        useNativeDriver: true,
      }).start();
      // Once the receipt has faded in, the purchase is done: a good moment to ask for a rating.
      const timer = setTimeout(() => {
        void recordCompletedDealAndMaybeAskForReview();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [confirmed]);

  const comps = activeTab?.comps;
  const avgComp = comps?.snapshots?.[0]?.avgSoldPrice;

  let pctOfComp: number | null = null;
  if (price && avgComp && avgComp > 0) {
    pctOfComp = Math.round((Number(price) / avgComp) * 100);
  }

  const photoUri: string | undefined =
    activeTab?.isExisting && activeTab?.cardData?.photos?.[0]
      ? activeTab.cardData.photos[0]
      : capturedPhoto
        ? `data:image/jpeg;base64,${capturedPhoto}`
        : activeTab?.bestMatchImageUrl || undefined;
  const cardMeta = [card?.year, card?.set_name, card?.variation].filter(Boolean).join(" · ");
  const gradeText = card?.grading
    ? `${card.grading.company ?? ""} ${card.grading.grade ?? ""}`.trim() || "Raw"
    : "Raw";
  const paymentInfo = paymentMethod ? getPaymentMethodInfo(paymentMethod) : null;
  const channelInfo = getChannelInfo(channel);

  const cardId = activeTab?.cardId;
  const variantId = activeTab?.variantId;

  const proceedToSave = () => {
    // Practice run: show the receipt, write nothing.
    if (isPractice) {
      setConfirmed(true);
      return;
    }
    if (isSaving || isPending || confirmed) return;
    setIsSaving(true);

    const dealRating =
      pctOfComp == null
        ? null
        : pctOfComp <= 75
          ? "good_deal"
          : pctOfComp <= 90
            ? "fair_price"
            : "overpaying";

    const gradeKey = card?.grading
      ? `${card.grading.company}_${card.grading.grade}`
      : "RAW";

    const activeListings = activeTab?.activeListings || comps?.activeListings || [];
    let maxActivePrice: number | undefined = undefined;
    if (Array.isArray(activeListings) && activeListings.length > 0) {
      const pList = activeListings
        .map((item: any) => parseFloat(item.price?.value ?? item.price ?? item.list_price ?? "0"))
        .filter((p: number) => p > 0);
      if (pList.length > 0) {
        maxActivePrice = Math.max(...pList);
      }
    }

    const payload = {
      cardId: cardId || undefined,
      variantId: variantId || undefined,
      playerId: activeTab?.playerId ?? "",
      playerName: card?.player_name ?? undefined,
      year: card?.year ? Number(card.year) : undefined,
      setName: card?.set_name ?? undefined,
      variation: card?.variation ?? undefined,
      cardNumber: card?.card_number ?? undefined,
      sport: card?.sport ?? undefined,
      gradeCompany: card?.grading?.company ?? undefined,
      gradeValue: card?.grading?.grade ?? undefined,
      gradeKey,
      certNumber: card?.grading?.cert_number ?? undefined,
      costBasis: price || 0,
      currentMarketValue: activeTab?.targetPrice ?? (avgComp ? parseFloat(avgComp) : undefined),
      notes: paymentMethod ? `Paid via ${paymentMethod}` : undefined,
      ebaySalesCompleted: activeTab?.recentSales ? JSON.stringify(activeTab.recentSales) : undefined,
      ebayActiveListings: activeTab?.activeListings ? JSON.stringify(activeTab.activeListings) : undefined,
      myslabsSalesCompleted: activeTab?.myslabsRecentSales ? JSON.stringify(activeTab.myslabsRecentSales) : undefined,
      myslabsActiveListings: activeTab?.myslabsActiveListings ? JSON.stringify(activeTab.myslabsActiveListings) : undefined,
      photos: (activeTab?.isExisting && activeTab?.cardData?.photos && activeTab.cardData.photos.length > 0)
        ? activeTab.cardData.photos
        : (capturedPhoto ? [capturedPhoto] : (activeTab?.bestMatchImageUrl ? [activeTab.bestMatchImageUrl] : undefined)),
      channel,
      paymentMethod: paymentMethod ?? null,
      dealRating,
      dailyLogId: activeLog?.id || null,
    };

    NetInfo.fetch().then((state) => {
      if (!state.isConnected) {
        useSyncStore.getState().addPendingTransaction("buy", payload);
        Toast.show({
          type: "info",
          text1: "Saved offline",
          text2: "This purchase will sync when you're back online.",
        });
        setIsSaving(false);
        setConfirmed(true);
        return;
      }

      // Online checkout path
      addToInventory(
        {
          cardId: payload.cardId,
          variantId: payload.variantId,
          playerId: payload.playerId,
          playerName: payload.playerName,
          year: payload.year,
          setName: payload.setName,
          variation: payload.variation,
          cardNumber: payload.cardNumber,
          sport: payload.sport,
          gradeCompany: payload.gradeCompany,
          gradeValue: payload.gradeValue,
          gradeKey: payload.gradeKey,
          certNumber: payload.certNumber,
          costBasis: payload.costBasis,
          currentMarketValue: payload.currentMarketValue,
          notes: payload.notes,
          ebaySalesCompleted: payload.ebaySalesCompleted,
          ebayActiveListings: payload.ebayActiveListings,
          myslabsSalesCompleted: payload.myslabsSalesCompleted,
          myslabsActiveListings: payload.myslabsActiveListings,
          photos: payload.photos,
        },
        {
          onSuccess: async (data: any) => {
            const inventoryId = data?.item?.id ?? null;
            if (inventoryId && capturedPhoto) {
              await uploadCardPhoto(inventoryId, capturedPhoto);
            }
            try {
              await apiClient.post(ENDPOINTS.transactions.buy, {
                inventoryId,
                playerId: payload.playerId,
                playerName: payload.playerName ?? "",
                price: String(price),
                costBasis: String(price),
                channel: payload.channel,
                paymentMethod: payload.paymentMethod,
                dealRating: payload.dealRating,
                compPriceAtTime: payload.currentMarketValue ? String(payload.currentMarketValue) : null,
                gradeKey: payload.gradeKey,
                cardSnapshot: JSON.stringify(card),
                dailyLogId: payload.dailyLogId,
              });
              if (userId) {
                queryClient.invalidateQueries({
                  queryKey: ["analytics", "daily", userId],
                });
                queryClient.invalidateQueries({
                  queryKey: ["analytics", "today-activity", userId],
                });
                queryClient.invalidateQueries({
                  queryKey: ["daily-logs", "active", userId],
                });
                queryClient.invalidateQueries({
                  queryKey: ["inventory", userId],
                });
              }
            } catch {
              // Non-fatal
            }
            setIsSaving(false);
            setConfirmed(true);
          },
          onError: () => {
            useSyncStore.getState().addPendingTransaction("buy", payload);
            Toast.show({
              type: "info",
              text1: "Saved offline",
              text2: "The connection dropped. This purchase will sync automatically when you're back online.",
            });
            setIsSaving(false);
            setConfirmed(true);
          },
        },
      );
    });
  };

  if (confirmed) {
    return (
      <SafeAreaView style={styles.container}>
        <ScreenHeader title="Receipt" leading="none" />

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.receiptScroll}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={[styles.summaryCard, { opacity: fadeAnim }]}>
            <Animated.View
              style={[styles.successCircle, { transform: [{ scale: checkScale }] }]}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Ionicons name="checkmark" size={44} color={COLORS.success} />
            </Animated.View>
            <Text style={styles.successTitle} accessibilityRole="header" accessibilityLiveRegion="polite">
              {isPractice ? "Practice done" : "Purchase complete"}
            </Text>
            <Text style={styles.successSub}>
              {isPractice ? "That's a whole buy. Nothing was saved." : "Recorded successfully"}
            </Text>

            <View style={[styles.divider, { marginVertical: 20 }]} />

            <View style={styles.receiptCardRow}>
              <CardThumb uri={photoUri} width={44} />
              <View style={{ flex: 1 }}>
                <Text style={styles.receiptCardName} numberOfLines={1}>
                  {card?.player_name ?? "Unknown card"}
                </Text>
                {!!cardMeta && (
                  <Text style={styles.receiptCardMeta} numberOfLines={1}>
                    {cardMeta}
                  </Text>
                )}
                <View style={{ marginTop: 6 }}>
                  <GradeBadge grade={gradeText} />
                </View>
              </View>
            </View>

            <View style={[styles.divider, { marginVertical: 16 }]} />

            <View style={styles.detailList}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Purchase price</Text>
                <Text style={[styles.detailValue, TYPE.tabular]}>{formatMoney(price)}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Paid with</Text>
                <Text style={styles.detailValue} numberOfLines={1}>
                  {paymentInfo?.label || "—"}
                </Text>
              </View>
              {activeLog ? (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Show</Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {activeLog.name}
                  </Text>
                </View>
              ) : null}
            </View>
          </Animated.View>
        </ScrollView>

        <BuyFooter style={{ gap: 8 }}>
          <Button
            label={isPractice ? "Scan a real card" : "Scan another card"}
            variant="buy"
            icon="scan-outline"
            onPress={() => {
              if (activeTab?.id) removeTab(activeTab.id);
              router.replace("/buy/scan");
            }}
          />
          {!isPractice ? (
            <Button
              label="View inventory"
              variant="secondary"
              onPress={() => {
                if (activeTab?.id) removeTab(activeTab.id);
                router.replace("/(tabs)/inventory");
              }}
            />
          ) : null}
          <Tappable
            style={styles.textBtn}
            onPress={() => {
              if (activeTab?.id) removeTab(activeTab.id);
              router.replace("/(tabs)/");
            }}
            accessibilityLabel="Back to Home"
          >
            <Text style={styles.textBtnText}>Back to Home</Text>
          </Tappable>
        </BuyFooter>
      </SafeAreaView>
    );
  }

  const deal = pctOfComp != null ? dealDisplay(pctOfComp) : null;

  return (
    <SafeAreaView style={styles.container}>
      <BuyStepHeader title="Review" step={5} />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Summary card */}
        <View style={styles.summaryCard}>
          <CardThumb uri={photoUri} width={88} style={{ marginBottom: 16 }} />
          <Text style={styles.cardName}>{card?.player_name ?? "Unknown card"}</Text>
          {!!cardMeta && <Text style={styles.cardMeta}>{cardMeta}</Text>}
          <GradeBadge grade={gradeText} size="md" />

          <View style={styles.divider} />

          <Text style={styles.priceLabel}>Purchase price</Text>
          <Text style={styles.priceValue} accessibilityLabel={`Purchase price ${price ? formatMoney(price) : "not set"}`}>
            {price ? formatMoney(price) : "—"}
          </Text>

          {deal && (
            <View
              style={[styles.dealBadge, { backgroundColor: `${deal.color}1F`, borderColor: `${deal.color}59` }]}
              accessibilityLabel={`${deal.label}, ${pctOfComp}% of comp`}
            >
              <Ionicons name={deal.icon} size={ICON_SIZE.sm} color={deal.color} />
              <Text style={[styles.dealBadgeText, { color: deal.color }]}>
                {deal.label} · {pctOfComp}% of comp
              </Text>
            </View>
          )}

          {(paymentMethod || channel) && (
            <View style={styles.detailList}>
              {paymentInfo && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Paid with</Text>
                  <View style={styles.detailValueRow}>
                    <OptionBadge icon={paymentInfo.icon} color={paymentInfo.color} />
                    <Text style={styles.detailValue} numberOfLines={1}>
                      {paymentInfo.label}
                    </Text>
                  </View>
                </View>
              )}
              {!!channel && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Bought at</Text>
                  <View style={styles.detailValueRow}>
                    <OptionBadge icon={channelInfo.icon} color={channelInfo.color} />
                    <Text style={styles.detailValue} numberOfLines={1}>
                      {channelInfo.label}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      <BuyFooter>
        <Button
          label="Confirm purchase"
          variant="buy"
          loading={isSaving || isPending}
          disabled={confirmed}
          onPress={() => {
            if (isSaving || isPending || confirmed) return;
            if (!card?.player_name || !price) {
              console.log("[CONFIRM] BLOCKED — missing card or price");
              haptics.error();
              return;
            }

            if (askBeforeSaving && !isPractice) {
              setShowLogAlert(true);
            } else {
              proceedToSave();
            }
          }}
        />

        <Tappable
          style={styles.textBtn}
          onPress={() => router.back()}
          accessibilityLabel="Cancel"
        >
          <Text style={styles.textBtnText}>Cancel</Text>
        </Tappable>
      </BuyFooter>

      <CustomAlertModal
        visible={showLogAlert}
        title="No show running"
        message="This purchase won't be part of a show. Save it anyway, or start a show first?"
        confirmText="Save anyway"
        cancelText="Start a show"
        iconName="alert-circle-outline"
        variant="warning"
        onConfirm={() => {
          setShowLogAlert(false);
          proceedToSave();
        }}
        onCancel={() => {
          setShowLogAlert(false);
          router.push("/(tabs)/");
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  receiptScroll: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 20, paddingVertical: 16 },
  summaryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
  },
  cardName: {
    ...TYPE.title3,
    color: COLORS.text,
    textAlign: "center",
  },
  cardMeta: {
    ...TYPE.footnote,
    color: COLORS.textSecondary,
    textAlign: "center",
    marginTop: 2,
    marginBottom: 10,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.border,
    alignSelf: "stretch",
    marginVertical: 20,
  },
  priceLabel: { ...TYPE.overline, color: COLORS.textMuted, marginBottom: 4 },
  priceValue: {
    ...TYPE.display,
    ...TYPE.tabular,
    fontSize: 40,
    lineHeight: 48,
    color: COLORS.text,
    marginBottom: 12,
  },
  dealBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: RADIUS.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
  },
  dealBadgeText: { ...TYPE.footnote, ...TYPE.tabular, fontWeight: "600" },
  detailList: { alignSelf: "stretch", gap: 12, marginTop: 20 },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 28,
  },
  detailLabel: { ...TYPE.subhead, color: COLORS.textSecondary },
  detailValueRow: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 },
  detailValue: { ...TYPE.subhead, fontWeight: "600", color: COLORS.text, flexShrink: 1, textAlign: "right" },
  optionBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  textBtn: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  textBtnText: { ...TYPE.subhead, fontWeight: "600", color: COLORS.textSecondary },
  successCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: `${COLORS.success}1F`,
    borderWidth: 1,
    borderColor: `${COLORS.success}59`,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  successTitle: { ...TYPE.title2, color: COLORS.text },
  successSub: { ...TYPE.subhead, color: COLORS.textSecondary, marginTop: 4 },
  receiptCardRow: { flexDirection: "row", gap: 12, alignItems: "center", alignSelf: "stretch" },
  receiptCardName: { ...TYPE.headline, color: COLORS.text },
  receiptCardMeta: { ...TYPE.footnote, color: COLORS.textSecondary, marginTop: 2 },
});
