import {
  View,
  Text,
  ScrollView,
  TextInput,
  TextInputProps,
  StyleSheet,
  StyleProp,
  ViewStyle,
  Alert,
  Image,
  ActivityIndicator,
  Modal,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useState, useMemo, useEffect, useCallback } from "react";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system";
import * as ImageManipulator from "expo-image-manipulator";
import { Button } from "../../src/components/ui/Button";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { Tappable } from "../../src/components/ui/Tappable";
import { IconButton } from "../../src/components/ui/IconButton";
import { CardThumb } from "../../src/components/ui/CardThumb";
import { GradeBadge } from "../../src/components/ui/GradeBadge";
import { SectionLabel } from "../../src/components/ui/SectionLabel";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { FadeInView } from "../../src/components/ui/FadeInView";
import { SkeletonRow } from "../../src/components/ui/Skeleton";
import { COLORS, SPACING, RADIUS, TYPE, ICON_SIZE } from "../../src/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { haptics } from "../../src/lib/haptics";
import { formatMoney } from "../../src/utils/format";

import { useActiveDailyLog } from "../../src/hooks/useDashboard";
import { useInventory, QUERY_KEYS } from "../../src/hooks/useCardScan";
import { cardService } from "../../src/services/cardService";
import { getGradeConfig } from "../(tabs)/inventory";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "../../src/stores/authStore";
import { apiClient } from "../../src/lib/apiClient";
import NetInfo from "@react-native-community/netinfo";
import { useSyncStore } from "../../src/stores/syncStore";
import Toast from "react-native-toast-message";

type IconName = keyof typeof Ionicons.glyphMap;

function calcMedian(items: any[]): number {
  if (!items.length) return 0;
  const prices = items
    .map((i) => parseFloat(i.soldPrice?.value ?? i.price?.value ?? i.price ?? "0"))
    .filter((v) => v > 0)
    .sort((a, b) => a - b);
  if (!prices.length) return 0;
  const mid = Math.floor(prices.length / 2);
  return prices.length % 2 !== 0 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2;
}

interface ReceivedCardConfig {
  id: string;
  query: string;
  playerName: string;
  photoUri?: string;
  costBasis: string;
  targetPrice: string;
  medianComp: number;
  ebaySalesCount: number;
  myslabsSalesCount: number;
  activeCount: number;
  isFetching: boolean;
  gradeCompany: string;
  gradeValue: string;
  gradeKey: string;
  year?: number;
  setName?: string;
  variation?: string;
  cardNumber?: string;
  certNumber?: string;
  autoGrade?: string;
  sport?: string;
  cardId?: string;
  variantId?: string;
}

const PAYMENT_METHODS: { id: string; label: string; icon: IconName }[] = [
  { id: "trade", label: "Trade", icon: "swap-horizontal-outline" },
  { id: "cash", label: "Cash", icon: "cash-outline" },
  { id: "zelle", label: "Zelle", icon: "card-outline" },
  { id: "venmo", label: "Venmo", icon: "wallet-outline" },
  { id: "paypal", label: "PayPal", icon: "logo-paypal" },
  { id: "credit_card", label: "Card", icon: "card-outline" },
];

const CHANNELS: { id: string; label: string; icon: IconName }[] = [
  { id: "card_show", label: "Card show", icon: "people-outline" },
  { id: "shop", label: "Shop", icon: "storefront-outline" },
  { id: "online", label: "Online", icon: "globe-outline" },
  { id: "local_deal", label: "Local deal", icon: "location-outline" },
  { id: "other", label: "Other", icon: "ellipsis-horizontal" },
];

const GRADE_COMPANIES = ["PSA", "BGS", "SGC", "CGC", "RAW"];

/** One calm line saying which daily log the trade will land in. */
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

/** A 48pt selectable chip; selected uses the blue "selected" treatment. */
function SelectChip({
  label,
  icon,
  selected,
  onPress,
}: {
  label: string;
  icon?: IconName;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Tappable
      onPress={onPress}
      pressScale={0.96}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      {icon && <Ionicons name={icon} size={ICON_SIZE.md} color={selected ? COLORS.text : COLORS.textSecondary} />}
      <Text style={[styles.chipText, selected && styles.chipTextSelected]} numberOfLines={1}>
        {label}
      </Text>
    </Tappable>
  );
}

/** A 48pt money field with a "$" prefix. */
function MoneyInput({
  label,
  containerStyle,
  raised,
  ...inputProps
}: { label: string; containerStyle?: StyleProp<ViewStyle>; raised?: boolean } & Omit<TextInputProps, "style">) {
  return (
    <View style={[styles.moneyField, raised && styles.moneyFieldRaised, containerStyle]}>
      <Text style={styles.moneyPrefix}>$</Text>
      <TextInput
        style={styles.moneyInput}
        placeholderTextColor={COLORS.textMuted}
        accessibilityLabel={label}
        {...inputProps}
      />
    </View>
  );
}

/** Labelled text field used in the review sheet. */
function Field({
  label,
  containerStyle,
  ...inputProps
}: { label: string; containerStyle?: StyleProp<ViewStyle> } & Omit<TextInputProps, "style">) {
  return (
    <View style={[{ flex: 1 }, containerStyle]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={styles.modalInput}
        placeholderTextColor={COLORS.textMuted}
        accessibilityLabel={label}
        {...inputProps}
      />
    </View>
  );
}

export default function TradeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id ?? "");
  const { data: activeLog } = useActiveDailyLog();

  // Load available inventory
  const { data: inventoryData, isLoading: isLoadingInventory } = useInventory({
    status: "unlisted",
    limit: 100,
  });

  const availableInventory = inventoryData?.items ?? [];

  // Step 1 State: Cards Given
  const [selectedInventoryIds, setSelectedInventoryIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  // Step 2 State: Cards Received External API Search & AI Camera Scan
  const [receivedCards, setReceivedCards] = useState<ReceivedCardConfig[]>([]);
  const [isScanningPhoto, setIsScanningPhoto] = useState(false);

  // Scanned Card Review Modal State
  const [scannedModalData, setScannedModalData] = useState<{
    photoUri: string;
    base64Data?: string;
    playerName: string;
    year: string;
    setName: string;
    variation: string;
    cardNumber: string;
    certNumber: string;
    autoGrade: string;
    gradeCompany: string;
    gradeValue: string;
    sport: string;
    cardId?: string;
    variantId?: string;
  } | null>(null);

  const [isConfirmingScannedCard, setIsConfirmingScannedCard] = useState(false);

  // Step 3 State: Payment & Channel
  const [cashDifference, setCashDifference] = useState("");
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState("trade");
  const [selectedChannel, setSelectedChannel] = useState("card_show");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filter inventory by search query
  const filteredInventory = useMemo(() => {
    if (!searchQuery.trim()) return availableInventory;
    const q = searchQuery.toLowerCase();
    return availableInventory.filter(
      (item: any) =>
        (item.player_name || "").toLowerCase().includes(q) ||
        (item.set_name || "").toLowerCase().includes(q) ||
        (item.year ? String(item.year) : "").includes(q)
    );
  }, [availableInventory, searchQuery]);

  // Selected inventory items details
  const selectedItems = useMemo(() => {
    return availableInventory.filter((item: any) =>
      selectedInventoryIds.includes(item.id)
    );
  }, [availableInventory, selectedInventoryIds]);

  const totalGivenValue = useMemo(() => {
    return selectedItems.reduce(
      (sum, item) => sum + parseFloat(item.current_market_value || "0"),
      0
    );
  }, [selectedItems]);

  const toggleSelectCard = (id: string) => {
    setSelectedInventoryIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const processCapturedPhoto = async (rawPhotoUri: string) => {
    setIsScanningPhoto(true);
    try {
      // Compress and resize image using ImageManipulator for fast AI scanning & low memory
      const manipResult = await ImageManipulator.manipulateAsync(
        rawPhotoUri,
        [{ resize: { width: 800 } }],
        { compress: 0.4, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );

      const photoUri = manipResult.uri;
      let base64Data = manipResult.base64;

      if (!base64Data) {
        base64Data = await FileSystem.readAsStringAsync(photoUri, {
          encoding: "base64",
        });
      }

      // Run RSL Vision AI Scan
      const scanRes = await cardService.scanImage(base64Data);
      const scanned = scanRes.card;

      setScannedModalData({
        photoUri,
        base64Data,
        playerName: scanned.player_name || "",
        year: String(scanned.year || new Date().getFullYear()),
        setName: scanned.set_name || "",
        variation: scanned.variation || (scanned as any).subset || "",
        cardNumber: scanned.card_number || "",
        certNumber: scanned.grading?.cert_number || "",
        autoGrade: (scanned.grading as any)?.auto_grade || "",
        gradeCompany: scanned.grading?.company || "PSA",
        gradeValue: scanned.grading?.grade || "10",
        sport: scanned.sport || "football",
        cardId: scanRes.cardId,
        variantId: scanRes.variantId,
      });

      haptics.success();
      Toast.show({
        type: "success",
        text1: "Card found",
        text2: "Check the details, then add it.",
      });
    } catch (err: any) {
      haptics.error();
      Alert.alert("Scan failed", err.message || "Could not identify the card. Try a clearer photo.");
    } finally {
      setIsScanningPhoto(false);
    }
  };

  // Check pending picker results if Android Activity was destroyed during camera/gallery capture
  useEffect(() => {
    ImagePicker.getPendingResultAsync()
      .then((res: any) => {
        if (!res) return;
        const list = Array.isArray(res) ? res : [res];
        for (const item of list) {
          if (!item.canceled && item.assets?.[0]?.uri) {
            processCapturedPhoto(item.assets[0].uri);
            break;
          }
        }
      })
      .catch(() => {});
  }, []);

  // AI Vision Camera Scan & Gallery Upload for Cards Received
  const handleScanCardReceived = async (useCamera: boolean) => {
    try {
      const permission = useCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert("Allow access", `Allow ${useCamera ? "camera" : "photo library"} access to scan cards.`);
        return;
      }

      const result = useCamera
        ? await ImagePicker.launchCameraAsync({
            quality: 0.4,
            mediaTypes: "images",
            allowsEditing: false,
            exif: false,
          })
        : await ImagePicker.launchImageLibraryAsync({
            quality: 0.4,
            mediaTypes: "images",
            allowsEditing: false,
            exif: false,
          });

      if (!result.canceled && result.assets?.[0]?.uri) {
        await processCapturedPhoto(result.assets[0].uri);
      }
    } catch (err: any) {
      haptics.error();
      Alert.alert("Scan failed", err.message || "Could not open the camera or photo library.");
    }
  };

  // Submit Scanned Card Review Modal & Fetch Comps
  const handleConfirmScannedModal = async () => {
    if (!scannedModalData) return;
    setIsConfirmingScannedCard(true);

    const {
      photoUri,
      playerName,
      year,
      setName,
      variation,
      cardNumber,
      certNumber,
      autoGrade,
      gradeCompany,
      gradeValue,
      sport,
      cardId,
      variantId,
    } = scannedModalData;

    const company = (gradeCompany || "PSA").toUpperCase().trim();
    const val = (gradeValue || "10").trim();
    const gradeKey = company === "RAW" || val === "RAW" ? "RAW" : `${company}_${val.replace(".", "")}`;

    const parsedYear = parseInt(year, 10) || new Date().getFullYear();
    const buildQuery = [
      playerName,
      parsedYear,
      setName,
      variation && variation !== "Base" ? variation : null,
      cardNumber ? `#${cardNumber}` : null,
      company !== "RAW" ? `${company} ${val}` : "RAW",
    ]
      .filter(Boolean)
      .join(" ");

    let median = 0;
    let ebaySalesCount = 0;
    let myslabsSalesCount = 0;
    let activeCount = 0;

    try {
      const [ebayRes, myslabsRes] = await Promise.allSettled([
        cardService.getEbaySold(buildQuery, 10, variantId, gradeKey),
        cardService.getMyslabsSold(buildQuery, 10),
      ]);

      const ebayData = ebayRes.status === "fulfilled" ? ebayRes.value : null;
      const myslabsData = myslabsRes.status === "fulfilled" ? myslabsRes.value : null;

      const ebaySold = ebayData?.sold30d?.items || [];
      const myslabsSold = myslabsData?.sold30d?.items || [];
      const ebayActive = ebayData?.activeListings || [];
      const myslabsActive = myslabsData?.activeListings || [];

      const allSold = [...ebaySold, ...myslabsSold];
      median = calcMedian(allSold);

      ebaySalesCount = ebaySold.length;
      myslabsSalesCount = myslabsSold.length;
      activeCount = ebayActive.length + myslabsActive.length;
    } catch (e) {
      console.warn("Comps lookup error for confirmed card", e);
    }

    const newCard: ReceivedCardConfig = {
      id: `rcv-${Date.now()}`,
      query: buildQuery,
      playerName: playerName || "Card",
      photoUri,
      costBasis: "0",
      targetPrice: median > 0 ? String(median.toFixed(2)) : "0",
      medianComp: median,
      ebaySalesCount,
      myslabsSalesCount,
      activeCount,
      isFetching: false,
      gradeCompany: company,
      gradeValue: val,
      gradeKey,
      year: parsedYear,
      setName,
      variation,
      cardNumber,
      certNumber,
      autoGrade,
      sport,
      cardId,
      variantId,
    };

    setReceivedCards((prev) => [...prev, newCard]);
    setScannedModalData(null);
    setIsConfirmingScannedCard(false);
    haptics.success();
    Toast.show({
      type: "success",
      text1: "Card added",
      text2: median > 0 ? `${playerName || "Card"} · median ${formatMoney(median)}` : `${playerName || "Card"} · no recent sales found`,
    });
  };

  const updateReceivedCard = (id: string, field: keyof ReceivedCardConfig, value: any) => {
    setReceivedCards((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: value } : c))
    );
  };

  const removeReceivedCard = (id: string) => {
    setReceivedCards((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSubmit = () => {
    if (selectedInventoryIds.length === 0) {
      haptics.warning();
      Alert.alert("Pick a card to give", "Select at least one card from your inventory.");
      return;
    }

    if (receivedCards.length === 0) {
      haptics.warning();
      Alert.alert("Add a card you're getting", "Scan or upload a photo of the card you're receiving.");
      return;
    }

    if (!activeLog) {
      haptics.warning();
      Alert.alert(
        "No active daily log",
        "This trade will be recorded outside a daily log. Record it anyway, or open a daily log first?",
        [
          { text: "Open daily log", onPress: () => router.push("/(tabs)/") },
          { text: "Record anyway", onPress: () => processSubmit() },
        ]
      );
    } else {
      processSubmit();
    }
  };

  const processSubmit = async () => {
    setIsSubmitting(true);

    const price = parseFloat(cashDifference) || 0;

    // Build cardsGiven payload from selected inventory items
    const cardsGivenPayload = selectedItems.map((item: any) => ({
      inventoryId: item.id,
      playerName: item.player_name,
      gradeKey: item.grade_key || "RAW",
      marketValue: parseFloat(item.current_market_value || "0"),
    }));

    // Build cardsReceived payload from external API comps cards
    const cardsReceivedPayload = receivedCards.map((card) => ({
      playerName: card.playerName || card.query,
      gradeKey: card.gradeKey || "RAW",
      gradeCompany: card.gradeCompany || "PSA",
      gradeValue: card.gradeValue || "10",
      costBasis: parseFloat(card.costBasis) || 0,
      marketValue: parseFloat(card.targetPrice) || card.medianComp || 0,
      year: card.year || new Date().getFullYear(),
      setName: card.setName || "Trade",
      variation: card.variation || "Base",
      cardNumber: card.cardNumber || "N/A",
      certNumber: card.certNumber || null,
      autoGrade: card.autoGrade || null,
      sport: card.sport || "football",
      cardId: card.cardId,
      variantId: card.variantId,
      photos: card.photoUri ? [card.photoUri] : undefined,
    }));

    const payload = {
      price,
      paymentMethod: selectedPaymentMethod,
      channel: selectedChannel,
      dailyLogId: activeLog?.id || null,
      cardsGiven: cardsGivenPayload,
      cardsReceived: cardsReceivedPayload,
    };

    try {
      const state = await NetInfo.fetch();
      if (!state.isConnected) {
        useSyncStore.getState().addPendingTransaction("trade", payload);
        haptics.success();
        Alert.alert("Saved offline", "This trade will sync when you're back online.", [
          { text: "OK", onPress: () => router.back() },
        ]);
        return;
      }

      await apiClient.post("/v1/transactions/trade", payload);
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.inventory(userId) });

      haptics.success();
      Alert.alert("Trade recorded", `${selectedItems.length} ${selectedItems.length === 1 ? "card" : "cards"} given, ${receivedCards.length} received. The new cards are in your inventory.`, [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (e: any) {
      haptics.error();
      Alert.alert("Trade not recorded", e?.message || "Could not record the trade. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  }, [queryClient]);

  const cashValue = parseFloat(cashDifference);
  const cashHint =
    !cashDifference.trim() || !Number.isFinite(cashValue) || cashValue === 0
      ? { text: "Positive if you pay cash, negative if you receive cash.", color: COLORS.textMuted }
      : cashValue > 0
        ? { text: `You pay ${formatMoney(cashValue)}`, color: COLORS.dangerText }
        : { text: `You receive ${formatMoney(Math.abs(cashValue))}`, color: COLORS.success };

  const hasTradeSummary = selectedInventoryIds.length > 0 || receivedCards.length > 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        // The bottom bar already pads for the home indicator, which the keyboard covers.
        keyboardVerticalOffset={-insets.bottom}
      >
        <ScreenHeader title="Record trade" leading="back" />

        <LogPill />

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          }
        >
          {/* SECTION 1: CARDS GIVEN */}
          <SectionLabel
            action={
              selectedInventoryIds.length > 0 ? (
                <Text style={styles.sectionMeta}>
                  {selectedInventoryIds.length} selected · {formatMoney(totalGivenValue)}
                </Text>
              ) : undefined
            }
          >
            Cards you give
          </SectionLabel>

          {/* Search Inventory Input */}
          <View style={styles.searchRow}>
            <Ionicons name="search-outline" size={ICON_SIZE.md} color={COLORS.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search your inventory"
              placeholderTextColor={COLORS.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCorrect={false}
              returnKeyType="search"
              accessibilityLabel="Search your inventory"
            />
            {searchQuery.length > 0 && (
              <IconButton
                icon="close-circle"
                label="Clear search"
                size={ICON_SIZE.md}
                color={COLORS.textMuted}
                onPress={() => setSearchQuery("")}
              />
            )}
          </View>

          {/* Inventory Cards List */}
          <View style={styles.inventoryContainer}>
            {isLoadingInventory ? (
              <View style={{ paddingHorizontal: SPACING.md }}>
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
              </View>
            ) : filteredInventory.length === 0 ? (
              searchQuery ? (
                <EmptyState icon="search-outline" title="No matches" message="Try a different player or set." />
              ) : (
                <EmptyState
                  icon="albums-outline"
                  title="No cards to trade"
                  message="Unlisted cards from your inventory show up here."
                />
              )
            ) : (
              <ScrollView style={{ maxHeight: 288 }} nestedScrollEnabled showsVerticalScrollIndicator keyboardShouldPersistTaps="handled">
                {filteredInventory.map((item: any, index: number) => {
                  const isSelected = selectedInventoryIds.includes(item.id);
                  const gradeCfg = getGradeConfig(item.grade_key, item);
                  const mktVal = parseFloat(item.current_market_value || "0");
                  const meta = [item.year, item.set_name, item.variation !== "Base" ? item.variation : null]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <FadeInView key={item.id} index={index}>
                      <Tappable
                        onPress={() => toggleSelectCard(item.id)}
                        pressScale={0.98}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: isSelected }}
                        accessibilityLabel={`${item.player_name}, ${gradeCfg.label}, ${formatMoney(mktVal)}`}
                        style={[styles.inventoryRow, isSelected && styles.inventoryRowSelected]}
                      >
                        <View style={styles.checkboxHit}>
                          <Ionicons
                            name={isSelected ? "checkbox" : "square-outline"}
                            size={ICON_SIZE.lg}
                            color={isSelected ? COLORS.primaryText : COLORS.textMuted}
                          />
                        </View>

                        <CardThumb uri={item.photos?.[0]} width={36} />

                        <View style={styles.rowBody}>
                          <Text style={styles.rowName} numberOfLines={1}>
                            {item.player_name}
                          </Text>
                          {!!meta && (
                            <Text style={styles.rowMeta} numberOfLines={1}>
                              {meta}
                            </Text>
                          )}
                        </View>

                        <View style={styles.rowRight}>
                          <GradeBadge grade={gradeCfg.label} />
                          <Text style={styles.rowPrice}>{formatMoney(mktVal)}</Text>
                        </View>
                      </Tappable>
                    </FadeInView>
                  );
                })}
              </ScrollView>
            )}
          </View>

          {/* SECTION 2: CARDS RECEIVED (SCAN PHOTO OR UPLOAD) */}
          <SectionLabel>Cards you receive</SectionLabel>

          {receivedCards.length === 0 && !isScanningPhoto && (
            <Text style={styles.helper}>Scan or upload a photo of each card you're getting.</Text>
          )}

          {/* Scan / Upload Action Bar */}
          <View style={styles.scanActions}>
            <Button
              label="Scan card"
              icon="camera-outline"
              variant="secondary"
              onPress={() => handleScanCardReceived(true)}
              disabled={isScanningPhoto}
              style={{ flex: 1 }}
            />
            <Button
              label="Upload photo"
              icon="images-outline"
              variant="secondary"
              onPress={() => handleScanCardReceived(false)}
              disabled={isScanningPhoto}
              style={{ flex: 1 }}
            />
          </View>

          {isScanningPhoto && (
            <FadeInView style={styles.scanningBanner}>
              <ActivityIndicator size="small" color={COLORS.primaryText} />
              <Text style={styles.scanningText}>Identifying card…</Text>
            </FadeInView>
          )}

          {/* Parsed / Scanned Received Cards */}
          {receivedCards.length > 0 && (
            <View style={{ marginTop: SPACING.md, gap: 12 }}>
              {receivedCards.map((card) => {
                const meta = [
                  card.year,
                  card.setName,
                  card.variation && card.variation !== "Base" ? card.variation : null,
                  card.cardNumber ? `#${card.cardNumber}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ");
                const grade = card.gradeKey === "RAW" ? "Raw" : `${card.gradeCompany} ${card.gradeValue}`;

                return (
                  <FadeInView key={card.id} style={styles.receivedCardBox}>
                    <View style={styles.receivedHeader}>
                      <CardThumb uri={card.photoUri} width={44} />

                      <View style={styles.rowBody}>
                        <Text style={styles.rowName} numberOfLines={1}>
                          {card.playerName}
                        </Text>
                        {!!meta && (
                          <Text style={styles.rowMeta} numberOfLines={1}>
                            {meta}
                          </Text>
                        )}
                        <View style={styles.receivedBadgeLine}>
                          <GradeBadge grade={grade} />
                          {card.certNumber ? (
                            <Text style={styles.certText} numberOfLines={1}>
                              Cert {card.certNumber}
                              {card.autoGrade ? ` · Auto ${card.autoGrade}` : ""}
                            </Text>
                          ) : null}
                        </View>
                      </View>

                      <IconButton
                        icon="close"
                        label={`Remove ${card.playerName}`}
                        size={ICON_SIZE.md}
                        color={COLORS.textMuted}
                        onPress={() => removeReceivedCard(card.id)}
                      />
                    </View>

                    {/* Comps summary */}
                    <View style={styles.compsSummaryRow}>
                      <Ionicons name="stats-chart-outline" size={ICON_SIZE.sm} color={COLORS.primaryText} />
                      <Text style={styles.compLabel}>Median comp</Text>
                      <Text style={styles.compValue}>
                        {card.medianComp > 0 ? formatMoney(card.medianComp) : "No recent sales"}
                      </Text>
                      <Text style={styles.compCount} numberOfLines={1}>
                        {card.ebaySalesCount} eBay · {card.myslabsSalesCount} MySlabs
                      </Text>
                    </View>

                    {/* Price Inputs: Cost Basis & Target Price */}
                    <View style={styles.receivedInputs}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.fieldLabel}>Your cost</Text>
                        <MoneyInput
                          label={`Your cost for ${card.playerName}`}
                          raised
                          keyboardType="decimal-pad"
                          placeholder="0.00"
                          value={card.costBasis}
                          onChangeText={(v) => updateReceivedCard(card.id, "costBasis", v)}
                        />
                      </View>

                      <View style={{ flex: 1 }}>
                        <Text style={styles.fieldLabel}>Market value</Text>
                        <MoneyInput
                          label={`Market value for ${card.playerName}`}
                          raised
                          keyboardType="decimal-pad"
                          placeholder="0.00"
                          value={card.targetPrice}
                          onChangeText={(v) => updateReceivedCard(card.id, "targetPrice", v)}
                        />
                      </View>
                    </View>
                  </FadeInView>
                );
              })}
            </View>
          )}

          {/* SECTION 3: TRANSACTION DETAILS */}
          <SectionLabel>Cash difference</SectionLabel>
          <MoneyInput
            label="Cash difference"
            placeholder="0"
            keyboardType="numbers-and-punctuation"
            value={cashDifference}
            onChangeText={setCashDifference}
          />
          <Text style={[styles.helper, { color: cashHint.color, marginTop: 6, marginBottom: 0 }]}>
            {cashHint.text}
          </Text>

          {/* Payment Method Selector */}
          <SectionLabel>Payment method</SectionLabel>
          <View style={styles.chipRow}>
            {PAYMENT_METHODS.map((pm) => (
              <SelectChip
                key={pm.id}
                label={pm.label}
                icon={pm.icon}
                selected={selectedPaymentMethod === pm.id}
                onPress={() => setSelectedPaymentMethod(pm.id)}
              />
            ))}
          </View>

          {/* Trade Channel Selector */}
          <SectionLabel>Where you traded</SectionLabel>
          <View style={styles.chipRow}>
            {CHANNELS.map((ch) => (
              <SelectChip
                key={ch.id}
                label={ch.label}
                icon={ch.icon}
                selected={selectedChannel === ch.id}
                onPress={() => setSelectedChannel(ch.id)}
              />
            ))}
          </View>
        </ScrollView>

        {/* Sticky submit */}
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
          {hasTradeSummary && (
            <Text style={styles.bottomSummary}>
              {selectedInventoryIds.length} given · {receivedCards.length} received
            </Text>
          )}
          <Button label="Record trade" onPress={handleSubmit} variant="primary" loading={isSubmitting} />
        </View>
      </KeyboardAvoidingView>

      {/* EDIT / REVIEW SCANNED CARD SHEET */}
      <Modal
        visible={!!scannedModalData}
        transparent
        animationType="slide"
        onRequestClose={() => setScannedModalData(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={-insets.bottom}
        >
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
            {/* Sheet Header */}
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle} accessibilityRole="header">
                Review card
              </Text>
              <IconButton icon="close" label="Close" onPress={() => setScannedModalData(null)} />
            </View>

            <Text style={styles.sheetIntro}>
              Check the details we read from the photo, then add the card to get its recent sales.
            </Text>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 12, paddingBottom: 4 }}
            >
              {/* Photo Preview Thumbnail */}
              {scannedModalData?.photoUri && (
                <View style={{ alignItems: "center", marginBottom: 4 }}>
                  <Image
                    source={{ uri: scannedModalData.photoUri }}
                    style={styles.modalThumb}
                    resizeMode="contain"
                    accessibilityLabel="Card photo"
                  />
                </View>
              )}

              {/* Player Name */}
              <Field
                label="Player"
                placeholder="e.g. Patrick Mahomes II"
                value={scannedModalData?.playerName || ""}
                onChangeText={(val) =>
                  setScannedModalData((prev) => (prev ? { ...prev, playerName: val } : prev))
                }
              />

              {/* Year & Card Number */}
              <View style={styles.fieldRow}>
                <Field
                  label="Year"
                  keyboardType="number-pad"
                  placeholder="2022"
                  value={scannedModalData?.year || ""}
                  onChangeText={(val) =>
                    setScannedModalData((prev) => (prev ? { ...prev, year: val } : prev))
                  }
                />
                <Field
                  label="Card #"
                  placeholder="DTPM"
                  value={scannedModalData?.cardNumber || ""}
                  onChangeText={(val) =>
                    setScannedModalData((prev) => (prev ? { ...prev, cardNumber: val } : prev))
                  }
                />
              </View>

              {/* Set Name & Variation / Subset */}
              <View style={styles.fieldRow}>
                <Field
                  label="Set"
                  placeholder="Panini Donruss"
                  value={scannedModalData?.setName || ""}
                  onChangeText={(val) =>
                    setScannedModalData((prev) => (prev ? { ...prev, setName: val } : prev))
                  }
                />
                <Field
                  label="Variation"
                  placeholder="Downtown!"
                  value={scannedModalData?.variation || ""}
                  onChangeText={(val) =>
                    setScannedModalData((prev) => (prev ? { ...prev, variation: val } : prev))
                  }
                />
              </View>

              {/* Grading Company */}
              <View>
                <Text style={styles.fieldLabel}>Grading company</Text>
                <View style={styles.chipRow}>
                  {GRADE_COMPANIES.map((company) => (
                    <SelectChip
                      key={company}
                      label={company === "RAW" ? "Raw" : company}
                      selected={scannedModalData?.gradeCompany === company}
                      onPress={() =>
                        setScannedModalData((prev) => (prev ? { ...prev, gradeCompany: company } : prev))
                      }
                    />
                  ))}
                </View>
              </View>

              {/* Card Grade, Auto Grade & Slab Cert Number */}
              {scannedModalData?.gradeCompany !== "RAW" && (
                <View style={styles.fieldRow}>
                  <Field
                    label="Grade"
                    placeholder="10"
                    value={scannedModalData?.gradeValue || "10"}
                    onChangeText={(val) =>
                      setScannedModalData((prev) => (prev ? { ...prev, gradeValue: val } : prev))
                    }
                  />
                  <Field
                    label="Auto grade"
                    placeholder="Optional"
                    value={scannedModalData?.autoGrade || ""}
                    onChangeText={(val) =>
                      setScannedModalData((prev) => (prev ? { ...prev, autoGrade: val } : prev))
                    }
                  />
                  <Field
                    label="Cert #"
                    containerStyle={{ flex: 1.5 }}
                    placeholder="93463931"
                    value={scannedModalData?.certNumber || ""}
                    onChangeText={(val) =>
                      setScannedModalData((prev) => (prev ? { ...prev, certNumber: val } : prev))
                    }
                  />
                </View>
              )}
            </ScrollView>

            {/* Sheet actions */}
            <View style={styles.sheetActions}>
              <Button
                label="Cancel"
                variant="secondary"
                onPress={() => setScannedModalData(null)}
                style={{ flex: 1 }}
                disabled={isConfirmingScannedCard}
              />
              <Button
                label="Add card"
                variant="primary"
                onPress={handleConfirmScannedModal}
                style={{ flex: 2 }}
                loading={isConfirmingScannedCard}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scrollContent: { paddingHorizontal: 20, paddingTop: 0, paddingBottom: 32 },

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
    marginBottom: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  logDot: { width: 8, height: 8, borderRadius: 4 },
  logText: { ...TYPE.footnote, color: COLORS.textSecondary, flexShrink: 1 },
  logName: { color: COLORS.text, fontWeight: "600" },
  logAction: { ...TYPE.footnote, color: COLORS.primaryText, fontWeight: "600" },

  sectionMeta: { ...TYPE.footnote, ...TYPE.tabular, color: COLORS.textSecondary, fontWeight: "600" },
  helper: { ...TYPE.footnote, color: COLORS.textMuted, marginBottom: 12 },

  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 48,
    paddingLeft: 14,
    paddingRight: 2,
    marginBottom: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchInput: { ...TYPE.body, flex: 1, height: 48, color: COLORS.text },

  inventoryContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  inventoryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 64,
    paddingVertical: 8,
    paddingRight: SPACING.md,
    paddingLeft: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  inventoryRowSelected: { backgroundColor: "rgba(37,99,235,0.12)" },
  checkboxHit: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  rowBody: { flex: 1, minWidth: 0 },
  rowName: { ...TYPE.headline, color: COLORS.text },
  rowMeta: { ...TYPE.footnote, color: COLORS.textMuted, marginTop: 2 },
  rowRight: { alignItems: "flex-end", gap: 4 },
  rowPrice: { ...TYPE.subhead, ...TYPE.tabular, color: COLORS.text, fontWeight: "600" },

  scanActions: { flexDirection: "row", gap: 8 },
  scanningBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    marginTop: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  scanningText: { ...TYPE.subhead, color: COLORS.textSecondary },

  receivedCardBox: {
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  receivedHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  receivedBadgeLine: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
  certText: { ...TYPE.caption, color: COLORS.textMuted, flexShrink: 1 },
  compsSummaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  compLabel: { ...TYPE.footnote, color: COLORS.textMuted },
  compValue: { ...TYPE.footnote, ...TYPE.tabular, color: COLORS.text, fontWeight: "600" },
  compCount: { ...TYPE.caption, color: COLORS.textMuted, flex: 1, textAlign: "right" },
  receivedInputs: { flexDirection: "row", gap: 8, marginTop: 12 },

  fieldLabel: { ...TYPE.footnote, color: COLORS.textSecondary, fontWeight: "600", marginBottom: 6 },
  fieldRow: { flexDirection: "row", gap: 8 },

  moneyField: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    paddingHorizontal: 14,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  moneyFieldRaised: { backgroundColor: COLORS.surfaceRaised },
  moneyPrefix: { ...TYPE.body, color: COLORS.textMuted, marginRight: 4 },
  moneyInput: { ...TYPE.body, ...TYPE.tabular, flex: 1, height: 48, color: COLORS.text, paddingVertical: 0 },

  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipSelected: { backgroundColor: "rgba(37,99,235,0.15)", borderColor: COLORS.primary },
  chipText: { ...TYPE.subhead, fontWeight: "600", color: COLORS.textSecondary },
  chipTextSelected: { color: COLORS.text },

  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 8,
    backgroundColor: COLORS.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  bottomSummary: { ...TYPE.footnote, ...TYPE.tabular, color: COLORS.textSecondary, textAlign: "center" },

  // Review sheet
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "92%",
    paddingTop: 8,
    paddingHorizontal: 20,
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: COLORS.border,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginRight: -10,
  },
  sheetTitle: { ...TYPE.title3, color: COLORS.text },
  sheetIntro: { ...TYPE.footnote, color: COLORS.textMuted, marginBottom: SPACING.md },
  modalThumb: {
    width: 100,
    height: 140,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalInput: {
    ...TYPE.callout,
    height: 48,
    paddingHorizontal: 12,
    paddingVertical: 0,
    backgroundColor: COLORS.surfaceRaised,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.text,
  },
  sheetActions: { flexDirection: "row", gap: 8, marginTop: SPACING.md },
});
