import React, { useState, useEffect, useCallback, useRef } from "react";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Modal,
  TextInput,
  Alert,
  Pressable,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import * as ImagePicker from "expo-image-picker";
import { useInventoryItem, QUERY_KEYS } from "../../src/hooks/useCardScan";
import { inventoryService } from "../../src/services/cardService";
import { useAuthStore } from "../../src/stores/authStore";
import { useDealTabStore } from "../../src/stores/dealTabStore";
import { useQueryClient } from "@tanstack/react-query";
import { format, isValid } from "date-fns";
import { Ionicons } from "@expo/vector-icons";
import { CustomAlertModal } from "../../src/components/ui/CustomAlertModal";
import { Tappable } from "../../src/components/ui/Tappable";
import { IconButton } from "../../src/components/ui/IconButton";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { CardThumb } from "../../src/components/ui/CardThumb";
import { GradeBadge } from "../../src/components/ui/GradeBadge";
import { SectionLabel } from "../../src/components/ui/SectionLabel";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { FadeInView } from "../../src/components/ui/FadeInView";
import { Skeleton } from "../../src/components/ui/Skeleton";
import { Button } from "../../src/components/ui/Button";
import { formatMoney, formatSignedMoney, formatPercent } from "../../src/utils/format";

import { COLORS, TYPE, RADIUS, ICON_SIZE } from "../../src/constants/theme";
const safeFormatDate = (dateVal: string | number | undefined | null) => {
  if (!dateVal) return "—";
  const date = new Date(dateVal);
  if (isNaN(date.getTime())) return "—";
  return format(date, "MMM d, yyyy");
};

const getListingUrl = (sale: any) => {
  if (!sale || typeof sale !== "object") return null;
  if (sale.itemWebUrl) return sale.itemWebUrl;
  if (sale.slab_link) return sale.slab_link;
  if (sale.itemId && sale.platform) {
    if (String(sale.platform).toLowerCase() === "ebay") return `https://www.ebay.com/itm/${sale.itemId}`;
    if (String(sale.platform).toLowerCase() === "myslabs") return `https://myslabs.com/slab/view/${sale.itemId}`;
  }
  if (sale.id && sale.platform && String(sale.platform).toLowerCase() === "myslabs") {
    return `https://myslabs.com/slab/view/${sale.id}`;
  }
  return null;
};

function getCompPrice(item: any): number {
  if (!item || typeof item !== "object") return 0;
  if (typeof item.price === "number" && !isNaN(item.price)) return item.price;
  if (typeof item.soldPrice === "number" && !isNaN(item.soldPrice)) return item.soldPrice;
  if (item.soldPrice?.value != null) {
    const p = parseFloat(String(item.soldPrice.value));
    if (!isNaN(p)) return p;
  }
  if (item.price?.value != null) {
    const p = parseFloat(String(item.price.value));
    if (!isNaN(p)) return p;
  }
  if (item.price != null && typeof item.price !== "object") {
    const p = parseFloat(String(item.price));
    if (!isNaN(p)) return p;
  }
  return 0;
}

function getCompImage(item: any): string | null {
  if (!item || typeof item !== "object") return null;
  if (item.image?.imageUrl) return item.image.imageUrl;
  if (item.slab_image_1) return item.slab_image_1;
  if (item.slab_image_1_thumbnail) return item.slab_image_1_thumbnail;
  if (item.photo) return item.photo;
  return null;
}

function calcMedian(items: any[]): number {
  if (!Array.isArray(items) || !items.length) return 0;
  const prices = items
    .map((i) => getCompPrice(i))
    .filter((v) => v > 0)
    .sort((a, b) => a - b);
  if (!prices.length) return 0;
  const mid = Math.floor(prices.length / 2);
  return prices.length % 2 !== 0 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2;
}

function safeParseJson(val: any): any[] {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return parsed;
      if (parsed && typeof parsed === "object") return [parsed];
      return [];
    } catch {
      return [];
    }
  }
  if (typeof val === "object") return [val];
  return [];
}

// Client-side comps filtering by grade_key classification from the ML model
function filterCompsByGrade(items: any[], selectedGrade: string): any[] {
  if (!Array.isArray(items)) return [];
  return items.filter(item => {
    if (!item || typeof item !== "object") return false;
    const title = String(item.title || "").toUpperCase();
    const condition = String(item.condition || "").toUpperCase();

    const isUngradedCondition = condition === "UNGRADED" || condition === "RAW";
    const isGradedCondition = condition === "GRADED" || condition === "SLABBED" || condition === "SLAB";

    const itemGrade = String(item.grade_key || "");
    if (itemGrade) {
      let parsedGrade = "RAW";
      if (itemGrade !== "RAW") {
        const numMatch = itemGrade.match(/_(\d+(?:\.\d+)?)$/);
        parsedGrade = numMatch ? numMatch[1] : (/^\d+(?:\.\d+)?$/.test(itemGrade) ? itemGrade : "RAW");
      }
      if (parsedGrade === selectedGrade) {
        if (selectedGrade !== "RAW" && isUngradedCondition) return false;
        return true;
      }
      return false;
    }

    if (selectedGrade === "RAW") {
      if (isGradedCondition) return false;
      return !/\b(PSA|BGS|SGC|CGC|CSG|BECKETT|GRADED|SLAB|SLABBED)\b/i.test(title);
    } else {
      if (isUngradedCondition) return false;

      if (/\b(READY|RAW|LOT|NOT\s+(?:PSA|BGS|SGC|CGC|CSG)|PSA\s*\?|\?\s*PSA)\b/i.test(title)) {
        return false;
      }

      const hasGradingCompany = /\b(PSA|BGS|SGC|CGC|CSG|BECKETT|GRADED|SLAB|SLABBED)\b/i.test(title);
      if (!hasGradingCompany) return false;

      if (selectedGrade === "9") {
        return /\b9\b/.test(title) && !/\b9\.5\b/.test(title);
      } else if (selectedGrade === "9.5") {
        return /\b9\.5\b/.test(title);
      } else if (selectedGrade === "10") {
        return /\b10\b/.test(title);
      } else {
        const escapedGrade = selectedGrade.replace(".", "\\.");
        const gradeRegex = new RegExp(`\\b${escapedGrade}\\b`);
        return gradeRegex.test(title);
      }
    }
  });
}

/** "PSA 10", "BGS 9.5", "RAW": the label shown in the grade badge. */
function getGradeLabel(gradeKey?: string, item?: any): string {
  const company = (item?.grade_company || item?.gradeCompany || '').toUpperCase().trim()
  const value = (item?.grade_value || item?.gradeValue || '').trim()

  if (gradeKey === 'RAW' || company === 'RAW') return "RAW"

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

  return `${finalCompany} ${finalValue}`.trim()
}

/** "Raw" or "Grade 9.5" for the comps grade picker. */
function gradeChoiceLabel(key: string): string {
  return key === "RAW" ? "Raw" : `Grade ${key}`;
}

/** A pill chip used for filters and choices: 36 tall, blue when selected. */
function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Tappable
      onPress={onPress}
      pressScale={0.95}
      accessibilityState={{ selected }}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, { color: selected ? COLORS.white : COLORS.textSecondary }]}>
        {label}
      </Text>
    </Tappable>
  );
}

/** One sold or active comp: photo, title, source badge and date, price. */
function CompRow({
  title,
  imgUri,
  price,
  dateStr,
  badgeLabel,
  badgeColor,
  url,
  isLast,
}: {
  title?: string;
  imgUri: string | null;
  price: number;
  dateStr?: string;
  badgeLabel: string;
  badgeColor: string;
  url: string | null;
  isLast: boolean;
}) {
  return (
    <Tappable
      onPress={() => url && WebBrowser.openBrowserAsync(url)}
      pressScale={0.99}
      haptic={url ? "tap" : "none"}
      accessibilityRole={url ? "link" : "text"}
      accessibilityLabel={`${title ?? "Listing"}, ${formatMoney(price)}${dateStr ? `, ${dateStr}` : ""}`}
      accessibilityHint={url ? "Opens the listing" : undefined}
      style={[styles.compRow, !isLast && styles.divider]}
    >
      <CardThumb uri={imgUri} width={36} />

      <View style={{ flex: 1, marginLeft: 12, marginRight: 12 }}>
        <Text numberOfLines={2} style={styles.compTitle}>
          {title}
        </Text>
        <View style={styles.compMetaRow}>
          <View style={[styles.platformBadge, { backgroundColor: badgeColor }]}>
            <Text style={styles.platformBadgeText}>{badgeLabel}</Text>
          </View>
          {!!dateStr && <Text style={styles.compDate}>{dateStr}</Text>}
        </View>
      </View>

      <View style={styles.compPriceWrap}>
        <Text style={styles.compPrice}>{formatMoney(price)}</Text>
        {!!url && (
          <Ionicons name="open-outline" size={ICON_SIZE.sm} color={COLORS.textMuted} style={{ marginTop: 4 }} />
        )}
      </View>
    </Tappable>
  );
}

/** Third-party marketplace colors, used only inside their source badges. */
const EBAY_RED = "#E53238";

export default function CardDetailScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id ?? "");
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

  const [selectedGradeKey, setSelectedGradeKey] = useState<string>("RAW");
  const { data: card, isLoading, isError } = useInventoryItem(id ?? "", selectedGradeKey);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  }, [queryClient]);

  const [compsSourceTab, setCompsSourceTab] = useState<"ebay_sold" | "ebay_active" | "myslabs_sold" | "myslabs_active">("ebay_sold");
  const [salesVisibleCount, setSalesVisibleCount] = useState(20);
  const [activeVisibleCount, setActiveVisibleCount] = useState(20);

  // Modals state
  const [showImageModal, setShowImageModal] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [isUpdatingImage, setIsUpdatingImage] = useState(false);

  const [showGradeModal, setShowGradeModal] = useState(false);
  const [editCompany, setEditCompany] = useState("PSA");
  const [editValue, setEditValue] = useState("10");
  const [isUpdatingGrade, setIsUpdatingGrade] = useState(false);

  const [showMetricsModal, setShowMetricsModal] = useState(false);
  const [editCostBasis, setEditCostBasis] = useState("");
  const [editTargetPrice, setEditTargetPrice] = useState("");
  const [isUpdatingMetrics, setIsUpdatingMetrics] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Track if initial grade key has been initialized for current card ID
  const initializedCardIdRef = useRef<string | null>(null);

  // Initialize selected grade key to card's actual inventory grade ONCE on initial load
  useEffect(() => {
    if (card?.grade_key && initializedCardIdRef.current !== id) {
      initializedCardIdRef.current = id ?? "";
      if (card.grade_key === "RAW") {
        setSelectedGradeKey("RAW");
      } else {
        const match = card.grade_key.match(/[\d\.]+/);
        setSelectedGradeKey(match ? match[0] : "RAW");
      }
    }
  }, [card, id]);

  // Image Edit Handlers
  const handleTakeCameraPhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Permission Required", "Please allow camera access to take a card photo.");
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: "images",
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.[0]?.uri) {
        setIsUpdatingImage(true);
        const uploaded = await inventoryService.uploadPhotoDirect(id ?? "", result.assets[0].uri);
        
        queryClient.setQueryData([...QUERY_KEYS.inventory(userId), "item", id], (old: any) => {
          if (!old) return old;
          return { ...old, photos: [uploaded.url] };
        });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.inventory(userId) });
        setShowImageModal(false);
      }
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to upload photo");
    } finally {
      setIsUpdatingImage(false);
    }
  };

  const handlePickGalleryImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Permission Required", "Please allow photo library access to upload a card photo.");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: "images",
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.[0]?.uri) {
        setIsUpdatingImage(true);
        const uploaded = await inventoryService.uploadPhotoDirect(id ?? "", result.assets[0].uri);
        
        queryClient.setQueryData([...QUERY_KEYS.inventory(userId), "item", id], (old: any) => {
          if (!old) return old;
          return { ...old, photos: [uploaded.url] };
        });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.inventory(userId) });
        setShowImageModal(false);
      }
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to upload photo");
    } finally {
      setIsUpdatingImage(false);
    }
  };

  // Grade Edit Handler
  const handleSaveGrade = async () => {
    setIsUpdatingGrade(true);
    try {
      const company = editCompany.toUpperCase().trim();
      const val = editValue.trim();
      const key = company === "RAW" || val === "RAW" ? "RAW" : `${company}_${val.replace(".", "")}`;

      await inventoryService.updateItem(id ?? "", {
        gradeCompany: company,
        gradeValue: val,
        gradeKey: key,
      });

      const numMatch = val.match(/[\d\.]+/);
      if (numMatch && company !== "RAW") {
        setSelectedGradeKey(numMatch[0]);
      } else {
        setSelectedGradeKey("RAW");
      }

      queryClient.setQueryData([...QUERY_KEYS.inventory(userId), "item", id], (old: any) => {
        if (!old) return old;
        return { ...old, grade_company: company, grade_value: val, grade_key: key };
      });
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.inventory(userId) });
      setShowGradeModal(false);
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to update grade");
    } finally {
      setIsUpdatingGrade(false);
    }
  };

  // Metrics Edit Handler
  const handleSaveMetrics = async () => {
    const cost = parseFloat(editCostBasis);
    const market = parseFloat(editTargetPrice);
    if (isNaN(cost) || isNaN(market)) {
      Alert.alert("Invalid Input", "Please enter valid numbers for cost and target price.");
      return;
    }

    setIsUpdatingMetrics(true);
    try {
      await inventoryService.updateItem(id ?? "", {
        costBasis: cost,
        currentMarketValue: market,
      });

      queryClient.setQueryData([...QUERY_KEYS.inventory(userId), "item", id], (old: any) => {
        if (!old) return old;
        return { ...old, cost_basis: String(cost), current_market_value: String(market) };
      });
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.inventory(userId) });
      setShowMetricsModal(false);
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to update pricing metrics");
    } finally {
      setIsUpdatingMetrics(false);
    }
  };


  if (isLoading && !card) {
    return (
      <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
        <ScreenHeader title="Card details" />
        <View style={styles.loadingWrap} accessibilityLabel="Loading card" accessible>
          <Skeleton width={180} height={252} radius={RADIUS.md} />
          <Skeleton width={180} height={22} style={{ marginTop: 20 }} />
          <Skeleton width={120} height={14} style={{ marginTop: 10 }} />
          <View style={[styles.statsRow, { marginTop: 28, alignSelf: "stretch" }]}>
            <Skeleton width="auto" height={84} radius={RADIUS.lg} style={{ flex: 1 }} />
            <Skeleton width="auto" height={84} radius={RADIUS.lg} style={{ flex: 1 }} />
          </View>
          <View style={[styles.statsRow, { marginTop: 12, alignSelf: "stretch" }]}>
            <Skeleton width="auto" height={84} radius={RADIUS.lg} style={{ flex: 1 }} />
            <Skeleton width="auto" height={84} radius={RADIUS.lg} style={{ flex: 1 }} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (isError || !card) {
    return (
      <SafeAreaView style={styles.screen}>
        <ScreenHeader title="Card details" />
        <View style={{ flex: 1, justifyContent: "center" }}>
          <EmptyState
            icon="alert-circle-outline"
            title="Card not found"
            message="It may have been sold or deleted."
            action={<Button label="Go back" variant="secondary" onPress={() => router.back()} />}
          />
        </View>
      </SafeAreaView>
    );
  }

  const costBasis = parseFloat(card.cost_basis ?? "0");
  const marketValue = parseFloat(card.current_market_value ?? "0");
  const maxActiveComp = parseFloat(card.grade_highest_active ?? "0");
  const effectiveMarket = maxActiveComp > 0 ? maxActiveComp : marketValue;
  const unrealizedGain = effectiveMarket > 0 ? effectiveMarket - costBasis : 0;
  const unrealizedGainPct =
    costBasis > 0 && effectiveMarket > 0
      ? Math.round(((effectiveMarket - costBasis) / costBasis) * 100)
      : 0;
  const _addedAtStr = card.added_at ? String(card.added_at).replace(' ', 'T') : null;
  const _addedAtRaw = _addedAtStr ? new Date(_addedAtStr) : null;
  const addedAt =
    _addedAtRaw && isValid(_addedAtRaw) ? _addedAtRaw : new Date();
  const daysHeld = typeof card.days_held === 'number' ? card.days_held : Math.floor((Date.now() - addedAt.getTime()) / 86400000);
  const gainColor = unrealizedGain >= 0 ? COLORS.success : COLORS.dangerText;

  // Parsing JSON comps datasets cached on DB
  const rawEbaySales = safeParseJson(card.ebay_sales_completed);
  const rawMyslabsSales = safeParseJson(card.myslabs_sales_completed);
  const rawEbayActive = safeParseJson(card.ebay_active_listings);
  const rawMyslabsActive = safeParseJson(card.myslabs_active_listings);

  const allSales = [...rawEbaySales, ...rawMyslabsSales];
  const allActive = [...rawEbayActive, ...rawMyslabsActive];

  const localEbaySales = allSales.filter((i: any) => i && typeof i === "object" && (!i.platform || String(i.platform).toLowerCase() === 'ebay')).map((i: any) => ({ ...i, platform: 'eBay' }));
  const localMyslabsSales = allSales.filter((i: any) => i && typeof i === "object" && i.platform && String(i.platform).toLowerCase() === 'myslabs').map((i: any) => ({ ...i, platform: 'MySlabs' }));

  const localEbayActive = allActive.filter((i: any) => i && typeof i === "object" && (!i.platform || String(i.platform).toLowerCase() === 'ebay')).map((i: any) => ({ ...i, platform: 'eBay' }));
  const localMyslabsActive = allActive.filter((i: any) => i && typeof i === "object" && i.platform && String(i.platform).toLowerCase() === 'myslabs').map((i: any) => ({ ...i, platform: 'MySlabs' }));

  // Filtering comps dynamically client-side by exact selectedGradeKey
  const filteredEbaySales = filterCompsByGrade(localEbaySales, selectedGradeKey);
  const filteredMyslabsSales = filterCompsByGrade(localMyslabsSales, selectedGradeKey);
  const filteredEbayActive = filterCompsByGrade(localEbayActive, selectedGradeKey);
  const filteredMyslabsActive = filterCompsByGrade(localMyslabsActive, selectedGradeKey);

  const sortedEbaySales = filteredEbaySales.filter((s: any) => getCompPrice(s) > 0).sort((a: any, b: any) => new Date(b.endDate ?? b.sold_date ?? 0).getTime() - new Date(a.endDate ?? a.sold_date ?? 0).getTime());
  const sortedMyslabsSales = filteredMyslabsSales.filter((s: any) => getCompPrice(s) > 0).sort((a: any, b: any) => new Date(b.endDate ?? b.sold_date ?? 0).getTime() - new Date(a.endDate ?? a.sold_date ?? 0).getTime());

  const sortedEbayActive = filteredEbayActive.sort((a: any, b: any) => getCompPrice(a) - getCompPrice(b));
  const sortedMyslabsActive = filteredMyslabsActive.sort((a: any, b: any) => getCompPrice(a) - getCompPrice(b));

  const soldCompsForSelectedGrade = [...sortedEbaySales, ...sortedMyslabsSales].sort((a: any, b: any) => new Date(b.endDate ?? b.sold_date ?? 0).getTime() - new Date(a.endDate ?? a.sold_date ?? 0).getTime());

  const gradesList = [
    "RAW",
    "5",
    "6",
    "7",
    "8",
    "9",
    "9.5",
    "10",
  ];

  const gradeLabel = getGradeLabel(card.grade_key, card);
  const selectedGradeName = gradeChoiceLabel(selectedGradeKey);
  const isAging = daysHeld >= 60;
  const metaLine = [
    card.card_number ? `#${card.card_number}` : null,
    card.cert_number ? `Cert ${card.cert_number}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const openMetricsEditor = () => {
    setEditCostBasis(String(costBasis));
    setEditTargetPrice(String(marketValue));
    setShowMetricsModal(true);
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <ScreenHeader
        title="Card details"
        trailing={
          <IconButton
            icon="trash-outline"
            label="Delete card"
            color={COLORS.textSecondary}
            onPress={() => setShowDeleteConfirm(true)}
          />
        }
      />

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primaryText}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* Card photo */}
        <FadeInView style={styles.hero}>
          <View>
            <CardThumb uri={card.photos?.[0]} width={180} fit="contain" />
            <IconButton
              icon="camera-outline"
              label={card.photos?.[0] ? "Change card photo" : "Add card photo"}
              variant="filled"
              size={ICON_SIZE.md}
              color={COLORS.text}
              style={styles.photoButton}
              onPress={() => {
                setImageUrlInput(card.photos?.[0] || "");
                setShowImageModal(true);
              }}
            />
          </View>

          {/* Player, set, grade */}
          <Text style={styles.playerName} accessibilityRole="header">
            {card.player_name}
          </Text>
          <Text style={styles.cardSubtitle}>
            {[
              card.year,
              card.set_name,
              card.variation && card.variation !== "Base"
                ? card.variation
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          {!!metaLine && <Text style={styles.metaLine}>{metaLine}</Text>}

          <View style={styles.badgeRow}>
            <GradeBadge grade={gradeLabel} size="md" />
            {card.listing_status && card.listing_status !== "unlisted" && (
              <View style={styles.statusBadge}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: card.listing_status === "listed" ? COLORS.primaryText : COLORS.success },
                  ]}
                />
                <Text
                  style={[
                    styles.statusBadgeText,
                    { color: card.listing_status === "listed" ? COLORS.primaryText : COLORS.success },
                  ]}
                >
                  {String(card.listing_status).toUpperCase()}
                </Text>
              </View>
            )}
            <IconButton
              icon="pencil-outline"
              label="Edit grade"
              size={ICON_SIZE.md}
              color={COLORS.textSecondary}
              style={{ marginLeft: -4 }}
              onPress={() => {
                setEditCompany(card.grade_company || "PSA");
                setEditValue(card.grade_value || "10");
                setShowGradeModal(true);
              }}
            />
          </View>
        </FadeInView>

        {/* Numbers */}
        <FadeInView index={1} style={styles.statsWrap}>
          <View style={styles.statsRow}>
            <Tappable
              onPress={openMetricsEditor}
              accessibilityLabel={`Cost basis ${formatMoney(costBasis)}`}
              accessibilityHint="Edit cost and target price"
              style={styles.statCell}
            >
              <View style={styles.statLabelRow}>
                <Text style={styles.statLabel}>Cost basis</Text>
                <Ionicons name="pencil-outline" size={ICON_SIZE.sm} color={COLORS.textMuted} />
              </View>
              <Text style={[styles.statValue, { color: COLORS.textSecondary }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {formatMoney(costBasis)}
              </Text>
            </Tappable>

            <Tappable
              onPress={openMetricsEditor}
              accessibilityLabel={`Target price ${marketValue > 0 ? formatMoney(marketValue) : "not set"}`}
              accessibilityHint="Edit cost and target price"
              style={styles.statCell}
            >
              <View style={styles.statLabelRow}>
                <Text style={styles.statLabel}>Target price</Text>
                <Ionicons name="pencil-outline" size={ICON_SIZE.sm} color={COLORS.textMuted} />
              </View>
              <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {marketValue > 0 ? formatMoney(marketValue) : "—"}
              </Text>
            </Tappable>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCell}>
              <Text style={styles.statLabel}>Highest active listing</Text>
              <Text
                style={[styles.statValue, { color: maxActiveComp > 0 ? COLORS.text : COLORS.textMuted }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                {maxActiveComp > 0 ? formatMoney(maxActiveComp) : "—"}
              </Text>
            </View>

            <View style={styles.statCell}>
              <Text style={styles.statLabel}>Days held</Text>
              <View style={styles.daysRow}>
                {isAging && <Ionicons name="time-outline" size={ICON_SIZE.md} color={COLORS.warning} />}
                <Text style={[styles.statValue, { color: isAging ? COLORS.warning : COLORS.text, marginTop: 0 }]}>
                  {daysHeld}d
                </Text>
              </View>
            </View>
          </View>

          <View style={[styles.statCell, styles.statCellWide]}>
            <Text style={styles.statLabel}>Unrealized P&amp;L</Text>
            {effectiveMarket > 0 ? (
              <>
                <Text style={[styles.statValueLarge, { color: gainColor }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {formatSignedMoney(unrealizedGain, false)}
                </Text>
                <Text style={[styles.statCaption, { color: gainColor }]}>
                  {formatPercent(unrealizedGainPct)} vs. cost
                </Text>
              </>
            ) : (
              <Text style={[styles.statValueLarge, { color: COLORS.textMuted }]}>—</Text>
            )}
          </View>
        </FadeInView>

        {/* Card details */}
        <View style={styles.section}>
          <SectionLabel>Card details</SectionLabel>
          <View style={styles.sectionCard}>
            {[
              { label: "Sport", value: card.sport },
              { label: "Manufacturer", value: card.manufacturer ?? "—" },
              { label: "Payment", value: card.notes ?? "—" },
              { label: "Added", value: format(addedAt, "MMM d, yyyy") },
            ].map((row, i, arr) => (
              <View
                key={row.label}
                style={[
                  styles.detailRow,
                  i < arr.length - 1 && styles.divider,
                ]}
              >
                <Text style={styles.detailLabel}>{row.label}</Text>
                <Text style={styles.detailValue} numberOfLines={2}>{row.value ?? "—"}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Comps by grade */}
        {(allSales.length > 0 || allActive.length > 0) && (
          <View style={styles.section}>
            <SectionLabel>Compare other grades</SectionLabel>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipScroller}
              contentContainerStyle={styles.chipRow}
            >
              {gradesList.map((item) => (
                <Chip
                  key={item}
                  label={gradeChoiceLabel(item)}
                  selected={selectedGradeKey === item}
                  onPress={() => setSelectedGradeKey(item)}
                />
              ))}
            </ScrollView>

            {/* Median for the selected grade, or a note when there is none */}
            {soldCompsForSelectedGrade.length > 0 ? (
              <View style={styles.avgBox}>
                <Text style={styles.avgLabel}>Median sold price · {selectedGradeName}</Text>
                <Text style={styles.avgValue}>
                  {formatMoney(calcMedian(soldCompsForSelectedGrade))}
                </Text>
                <Text style={styles.avgCaption}>
                  From {soldCompsForSelectedGrade.length} verified {soldCompsForSelectedGrade.length === 1 ? "sale" : "sales"}
                </Text>
              </View>
            ) : (
              <View style={styles.noDataBox}>
                <Ionicons name="alert-circle-outline" size={ICON_SIZE.lg} color={COLORS.warning} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.noDataTitle}>No sales for {selectedGradeName} yet</Text>
                  <Text style={styles.noDataText}>
                    We don't have recent verified sales for this grade.
                  </Text>
                </View>
              </View>
            )}

            {/* Source tabs (shown when sales or active listings exist) */}
            {(soldCompsForSelectedGrade.length > 0 || sortedEbayActive.length > 0 || sortedMyslabsActive.length > 0) && (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.chipScroller}
                  contentContainerStyle={styles.chipRow}
                >
                  {[
                    { id: "ebay_sold", label: "eBay sold" },
                    { id: "ebay_active", label: "eBay active" },
                    { id: "myslabs_sold", label: "MySlabs sold" },
                    { id: "myslabs_active", label: "MySlabs active" },
                  ].map((tab) => (
                    <Chip
                      key={tab.id}
                      label={tab.label}
                      selected={compsSourceTab === tab.id}
                      onPress={() => setCompsSourceTab(tab.id as any)}
                    />
                  ))}
                </ScrollView>

                {/* Comps list */}
                <View style={styles.sectionCard}>
                  {compsSourceTab === "ebay_sold" && (
                    sortedEbaySales.length > 0 ? (
                      sortedEbaySales.slice(0, salesVisibleCount).map((sale: any, i: number, arr: any[]) => (
                        <CompRow
                          key={`ebay-sold-${sale.itemId || sale.id || "item"}-${i}`}
                          title={sale.title}
                          imgUri={getCompImage(sale)}
                          price={getCompPrice(sale)}
                          dateStr={safeFormatDate(sale.endDate ?? sale.sold_date)}
                          badgeLabel="eBay"
                          badgeColor={EBAY_RED}
                          url={getListingUrl(sale)}
                          isLast={i === arr.length - 1}
                        />
                      ))
                    ) : (
                      <Text style={styles.compEmpty}>No eBay sold comps for this grade.</Text>
                    )
                  )}

                  {compsSourceTab === "ebay_active" && (
                    sortedEbayActive.length > 0 ? (
                      sortedEbayActive.slice(0, activeVisibleCount).map((item: any, i: number, arr: any[]) => (
                        <CompRow
                          key={`ebay-active-${item.itemId || item.id || "item"}-${i}`}
                          title={item.title}
                          imgUri={getCompImage(item)}
                          price={getCompPrice(item)}
                          badgeLabel="eBay active"
                          badgeColor={EBAY_RED}
                          url={getListingUrl(item)}
                          isLast={i === arr.length - 1}
                        />
                      ))
                    ) : (
                      <Text style={styles.compEmpty}>No eBay active listings for this grade.</Text>
                    )
                  )}

                  {compsSourceTab === "myslabs_sold" && (
                    sortedMyslabsSales.length > 0 ? (
                      sortedMyslabsSales.slice(0, salesVisibleCount).map((sale: any, i: number, arr: any[]) => (
                        <CompRow
                          key={`myslabs-sold-${sale.itemId || sale.id || "item"}-${i}`}
                          title={sale.title}
                          imgUri={getCompImage(sale)}
                          price={getCompPrice(sale)}
                          dateStr={safeFormatDate(sale.endDate ?? sale.sold_date)}
                          badgeLabel="MySlabs"
                          badgeColor={COLORS.primary}
                          url={getListingUrl(sale)}
                          isLast={i === arr.length - 1}
                        />
                      ))
                    ) : (
                      <Text style={styles.compEmpty}>No MySlabs sold comps for this grade.</Text>
                    )
                  )}

                  {compsSourceTab === "myslabs_active" && (
                    sortedMyslabsActive.length > 0 ? (
                      sortedMyslabsActive.slice(0, activeVisibleCount).map((item: any, i: number, arr: any[]) => (
                        <CompRow
                          key={`myslabs-active-${item.itemId || item.id || "item"}-${i}`}
                          title={item.title}
                          imgUri={getCompImage(item)}
                          price={getCompPrice(item)}
                          badgeLabel="MySlabs active"
                          badgeColor={COLORS.primary}
                          url={getListingUrl(item)}
                          isLast={i === arr.length - 1}
                        />
                      ))
                    ) : (
                      <Text style={styles.compEmpty}>No MySlabs active listings for this grade.</Text>
                    )
                  )}
                </View>
              </>
            )}
          </View>
        )}
      </ScrollView>

      {/* Sticky main action */}
      <View style={[styles.bottomActions, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Button
          label="Quick sale"
          variant="primary"
          icon="flash-outline"
          style={{ flex: 1 }}
          onPress={() => {
            useDealTabStore.getState().addTab({
              type: "sell",
              step: 3,
              cardData: card,
              cardId: card.card_id || card.id,
              variantId: card.variant_id,
              playerId: card.player_id,
              avgComp: parseFloat(card.current_market_value || card.currentMarketValue || "0"),
              capturedPhoto: card.photos?.[0],
              isExisting: true,
            });
            router.push("/sell/price");
          }}
        />
      </View>

      {/* Photo modal */}
      <Modal
        visible={showImageModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowImageModal(false)}
      >
        <Pressable
          style={modalStyles.overlay}
          onPress={() => setShowImageModal(false)}
        >
          <Pressable style={modalStyles.content}>
            <View style={modalStyles.header}>
              <Text style={modalStyles.title}>Card photo</Text>
              <IconButton
                icon="close"
                label="Close"
                color={COLORS.textSecondary}
                onPress={() => setShowImageModal(false)}
              />
            </View>

            <Button
              label="Take photo"
              icon="camera-outline"
              variant="secondary"
              onPress={handleTakeCameraPhoto}
              disabled={isUpdatingImage}
              style={{ marginBottom: 12 }}
            />
            <Button
              label="Choose from library"
              icon="images-outline"
              variant="secondary"
              onPress={handlePickGalleryImage}
              disabled={isUpdatingImage}
            />

            {isUpdatingImage && (
              <View style={modalStyles.uploadingRow}>
                <ActivityIndicator size="small" color={COLORS.textSecondary} />
                <Text style={modalStyles.uploadingText}>Uploading photo…</Text>
              </View>
            )}

            <View style={modalStyles.btnRow}>
              <Button
                label="Cancel"
                variant="ghost"
                onPress={() => setShowImageModal(false)}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Grade modal */}
      <Modal
        visible={showGradeModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowGradeModal(false)}
      >
        <Pressable
          style={modalStyles.overlay}
          onPress={() => setShowGradeModal(false)}
        >
          <Pressable style={modalStyles.content}>
            <View style={modalStyles.header}>
              <Text style={modalStyles.title}>Edit grade</Text>
              <IconButton
                icon="close"
                label="Close"
                color={COLORS.textSecondary}
                onPress={() => setShowGradeModal(false)}
              />
            </View>

            <Text style={modalStyles.label}>Grading company</Text>
            <View style={modalStyles.chipContainer}>
              {["PSA", "BGS", "SGC", "CGC", "RAW"].map((co) => (
                <Chip
                  key={co}
                  label={co === "RAW" ? "Raw" : co}
                  selected={editCompany === co}
                  onPress={() => setEditCompany(co)}
                />
              ))}
            </View>

            {editCompany !== "RAW" && (
              <>
                <Text style={[modalStyles.label, { marginTop: 20 }]}>Grade</Text>
                <View style={modalStyles.chipContainer}>
                  {["10", "9.5", "9", "8.5", "8", "7", "6", "5"].map((gv) => (
                    <Chip
                      key={gv}
                      label={gv}
                      selected={editValue === gv}
                      onPress={() => setEditValue(gv)}
                    />
                  ))}
                </View>
              </>
            )}

            <View style={modalStyles.btnRow}>
              <Button
                label="Cancel"
                variant="ghost"
                onPress={() => setShowGradeModal(false)}
              />
              <Button
                label="Save grade"
                onPress={handleSaveGrade}
                loading={isUpdatingGrade}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Cost and target price modal */}
      <Modal
        visible={showMetricsModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMetricsModal(false)}
      >
        <Pressable
          style={modalStyles.overlay}
          onPress={() => setShowMetricsModal(false)}
        >
          <Pressable style={modalStyles.content}>
            <View style={modalStyles.header}>
              <Text style={modalStyles.title}>Edit cost and target price</Text>
              <IconButton
                icon="close"
                label="Close"
                color={COLORS.textSecondary}
                onPress={() => setShowMetricsModal(false)}
              />
            </View>

            <Text style={modalStyles.label}>Cost basis</Text>
            <View style={modalStyles.inputWrap}>
              <Text style={modalStyles.inputPrefix}>$</Text>
              <TextInput
                style={modalStyles.input}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={COLORS.textMuted}
                value={editCostBasis}
                onChangeText={setEditCostBasis}
                accessibilityLabel="Cost basis in dollars"
              />
            </View>

            <Text style={[modalStyles.label, { marginTop: 16 }]}>Target price</Text>
            <View style={modalStyles.inputWrap}>
              <Text style={modalStyles.inputPrefix}>$</Text>
              <TextInput
                style={modalStyles.input}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={COLORS.textMuted}
                value={editTargetPrice}
                onChangeText={setEditTargetPrice}
                accessibilityLabel="Target price in dollars"
              />
            </View>

            <View style={modalStyles.btnRow}>
              <Button
                label="Cancel"
                variant="ghost"
                onPress={() => setShowMetricsModal(false)}
              />
              <Button
                label="Save prices"
                onPress={handleSaveMetrics}
                loading={isUpdatingMetrics}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <CustomAlertModal
        visible={showDeleteConfirm}
        title="Delete Card"
        message={`Are you sure you want to delete "${card?.player_name || "this card"}" from your inventory? Comps and player info will remain saved.`}
        confirmText="Delete Card"
        cancelText="Cancel"
        iconName="trash-outline"
        variant="danger"
        onConfirm={async () => {
          try {
            await inventoryService.deleteItem(id ?? "");
            await queryClient.invalidateQueries();
            setShowDeleteConfirm(false);
            router.back();
          } catch (err: any) {
            console.error(err);
            setShowDeleteConfirm(false);
          }
        }}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </SafeAreaView>
  );
}

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  content: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    marginRight: -12,
  },
  title: { ...TYPE.title3, color: COLORS.text, flex: 1 },
  label: {
    ...TYPE.overline,
    color: COLORS.textMuted,
    marginBottom: 8,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
  },
  inputPrefix: { ...TYPE.body, color: COLORS.textMuted, marginRight: 4 },
  input: {
    flex: 1,
    height: 48,
    ...TYPE.body,
    ...TYPE.tabular,
    fontWeight: "600",
    color: COLORS.text,
  },
  chipContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  uploadingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 16,
  },
  uploadingText: { ...TYPE.footnote, color: COLORS.textSecondary },
  btnRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 8,
    marginTop: 24,
  },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  loadingWrap: { alignItems: "center", paddingHorizontal: 20, paddingTop: 8 },

  hero: {
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  photoButton: {
    position: "absolute",
    right: -14,
    bottom: -14,
  },
  playerName: {
    ...TYPE.title2,
    color: COLORS.text,
    textAlign: "center",
    marginTop: 24,
  },
  cardSubtitle: { ...TYPE.subhead, color: COLORS.textSecondary, textAlign: "center", marginTop: 4 },
  metaLine: { ...TYPE.caption, ...TYPE.tabular, color: COLORS.textMuted, textAlign: "center", marginTop: 4 },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.xs,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceRaised,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusBadgeText: { ...TYPE.caption, lineHeight: 16, fontWeight: "700", letterSpacing: 0.4 },

  statsWrap: {
    paddingHorizontal: 20,
    marginTop: 16,
    gap: 12,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
  },
  statCell: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statCellWide: { flex: 0 },
  statLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statLabel: { ...TYPE.caption, color: COLORS.textMuted },
  statValue: {
    ...TYPE.title3,
    ...TYPE.tabular,
    fontWeight: "700",
    color: COLORS.text,
    marginTop: 6,
  },
  statValueLarge: {
    ...TYPE.title2,
    ...TYPE.tabular,
    marginTop: 6,
  },
  statCaption: { ...TYPE.caption, ...TYPE.tabular, marginTop: 2 },
  daysRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },

  section: { paddingHorizontal: 20, marginTop: 8 },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  divider: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 16,
  },
  detailLabel: { ...TYPE.subhead, color: COLORS.textSecondary },
  detailValue: { ...TYPE.subhead, fontWeight: "600", color: COLORS.text, flexShrink: 1, textAlign: "right" },

  chipScroller: { flexGrow: 0, marginHorizontal: -20 },
  chipRow: { paddingHorizontal: 20, paddingBottom: 12, gap: 8 },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: RADIUS.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { ...TYPE.subhead, fontWeight: "600" },

  avgBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
  },
  avgLabel: { ...TYPE.overline, color: COLORS.textMuted },
  avgValue: { ...TYPE.title1, ...TYPE.tabular, color: COLORS.text, marginTop: 6 },
  avgCaption: { ...TYPE.caption, color: COLORS.textMuted, marginTop: 4 },
  noDataBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
  },
  noDataTitle: { ...TYPE.headline, color: COLORS.text },
  noDataText: { ...TYPE.footnote, color: COLORS.textSecondary, marginTop: 2 },

  compRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  compTitle: { ...TYPE.footnote, fontWeight: "500", color: COLORS.text },
  compMetaRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
  compDate: { ...TYPE.caption, color: COLORS.textMuted },
  compPriceWrap: { alignItems: "flex-end" },
  compPrice: { ...TYPE.callout, ...TYPE.tabular, fontWeight: "600", color: COLORS.text },
  compEmpty: { ...TYPE.footnote, color: COLORS.textMuted, textAlign: "center", padding: 20 },
  platformBadge: {
    borderRadius: RADIUS.xs,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  platformBadgeText: { ...TYPE.caption, fontWeight: "600", color: COLORS.white },

  bottomActions: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
});
