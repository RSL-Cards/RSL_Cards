import React, { useEffect, useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Linking,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useDealTabStore } from "../../src/stores/dealTabStore";
import { useInventoryItem } from "../../src/hooks/useCardScan";
import { format } from "date-fns";
import type { EbaySoldItem, EbaySearchItem } from "../../src/services/cardService";
import { isGraded } from "../../src/utils/gradeHelper";
import { Tappable } from "../../src/components/ui/Tappable";
import { Button } from "../../src/components/ui/Button";
import { CardThumb } from "../../src/components/ui/CardThumb";
import { GradeBadge } from "../../src/components/ui/GradeBadge";
import { SectionLabel } from "../../src/components/ui/SectionLabel";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { FadeInView } from "../../src/components/ui/FadeInView";
import { Skeleton, SkeletonRow } from "../../src/components/ui/Skeleton";
import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../../src/constants/theme";
import { formatMoney, formatPercent } from "../../src/utils/format";
import { BuyFooter, BuyStepHeader } from "./_layout";

/** "Raw" or "Grade 9.5", as shown on chips and labels. */
const gradeChipLabel = (g: string) => (g === "RAW" ? "Raw" : `Grade ${g}`);
const safeFormatDate = (dateVal: string | number | undefined | null) => {
  if (!dateVal) return "—";
  const date = new Date(dateVal);
  if (isNaN(date.getTime())) return "—";
  return format(date, "MMM d, yyyy");
};

const getListingUrl = (sale: any) => {
  if (sale.itemWebUrl) return sale.itemWebUrl;
  if (sale.itemId && sale.platform) {
    if (sale.platform.toLowerCase() === "ebay") return `https://www.ebay.com/itm/${sale.itemId}`;
    if (sale.platform.toLowerCase() === "myslabs") return `https://myslabs.com/slab/view/${sale.itemId}`;
  }
  return null;
};

// Cleaning helper to strip out grading terms from search keywords
function cleanQueryString(query: string): string {
  if (!query) return "";
  return query
    .replace(/\b(psa|bgs|sgc|cgc)\b\s*\d+(\.\d+)?/gi, "")
    .replace(/\b(psa|bgs|sgc|cgc|graded|slab|slabbed)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function buildEbayQuery(card: any): string {
  if (!card) return "";
  if (card.search_string?.trim()) {
    return cleanQueryString(card.search_string.trim());
  }
  const query = [
    card.player_name, 
    card.year, 
    card.set_name, 
    card.variation !== "Base" ? card.variation : "", 
    card.is_autograph ? "Auto" : "",
    card.is_relic ? "Patch" : "",
    card.card_number ? `#${card.card_number}` : ""
  ].filter(Boolean).join(" ");
  
  return cleanQueryString(query);
}

function buildMyslabsQuery(card: any): string {
  if (!card) return "";
  return buildEbayQuery(card);
}

function buildGradeQuery(card: any, grade: string): string {
  if (!card) return "";
  const formattedCardNum = card.card_number
    ? (String(card.card_number).startsWith("#") ? card.card_number : `#${card.card_number}`)
    : "";

  const base = card.search_string?.trim() || [
    card.player_name,
    card.year,
    card.set_name,
    card.variation !== "Base" ? card.variation : "",
    formattedCardNum
  ].filter(Boolean).join(" ");

  const cleanedBase = cleanQueryString(base);

  if (grade === "RAW") {
    return `${cleanedBase} -psa -bgs -sgc -cgc -slab -graded`.trim();
  }

  const company = card.grading?.company || "PSA";
  return `${cleanedBase} ${company} ${grade}`.trim();
}

function calcAvg(items: EbaySoldItem[]): number {
  if (!items.length) return 0;
  const prices = items
    .map((i) => parseFloat(i.soldPrice?.value ?? "0"))
    .filter((v) => v > 0);
  if (!prices.length) return 0;
  return prices.reduce((a, b) => a + b, 0) / prices.length;
}

function calcMedian(items: EbaySoldItem[]): number {
  if (!items.length) return 0;
  const prices = items
    .map((i) => parseFloat(i.soldPrice?.value ?? "0"))
    .filter((v) => v > 0)
    .sort((a, b) => a - b);
  if (!prices.length) return 0;
  const mid = Math.floor(prices.length / 2);
  return prices.length % 2 !== 0 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2;
}

// Client-side comps filtering by grade_key classification from the ML model
function filterCompsByGrade(items: any[], selectedGrade: string): any[] {
  return items.filter(item => {
    const title = (item.title || "").toUpperCase();
    const condition = (item.condition || "").toUpperCase();

    // 1. Explicit condition checks
    const isUngradedCondition = condition === "UNGRADED" || condition === "RAW";
    const isGradedCondition = condition === "GRADED" || condition === "SLABBED" || condition === "SLAB";

    // 2. Check if item has a grade_key field from DB cache (PSA_10 or numeric "10")
    const itemGrade = item.grade_key || "";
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

    // 3. Fallback/API: Filter based on listing title & condition matching the selected grade
    if (selectedGrade === "RAW") {
      if (isGradedCondition) return false;
      return !/\b(PSA|BGS|SGC|CGC|CSG|BECKETT|GRADED|SLAB|SLABBED)\b/i.test(title);
    } else {
      if (isUngradedCondition) return false;

      // Filter out titles indicating it is a raw card trying to sound graded
      if (/\b(READY|RAW|LOT|NOT\s+(?:PSA|BGS|SGC|CGC|CSG)|PSA\s*\?|\?\s*PSA)\b/i.test(title)) {
        return false;
      }

      // Graded card titles must contain a grading company and the exact grade number
      const hasGradingCompany = /\b(PSA|BGS|SGC|CGC|CSG|BECKETT|GRADED|SLAB|SLABBED)\b/i.test(title);
      if (!hasGradingCompany) return false;

      // Ensure the exact grade number is present.
      if (selectedGrade === "9") {
        // Avoid matching "9.5" when grade is "9"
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

function DealRatingBadge({
  buyPrice,
  avgComp,
}: {
  buyPrice?: number;
  avgComp: number;
}) {
  if (!buyPrice || !avgComp) return null;
  const ratio = buyPrice / avgComp;
  let color = COLORS.textSecondary,
    label = "Fair price",
    icon: keyof typeof Ionicons.glyphMap = "swap-horizontal-outline";
  if (ratio <= 0.85) {
    color = COLORS.success;
    label = "Great deal";
    icon = "flame-outline";
  } else if (ratio <= 0.95) {
    color = COLORS.success;
    label = "Good deal";
    icon = "checkmark-circle-outline";
  } else if (ratio > 1.05) {
    color = COLORS.warning;
    label = "Overpaying";
    icon = "alert-circle-outline";
  }
  return (
    <View style={{ alignItems: "center", marginVertical: 16 }}>
      <View
        style={[styles.dealPill, { backgroundColor: `${color}1F`, borderColor: `${color}59` }]}
        accessibilityLabel={`${label}, buying at ${Math.round(ratio * 100)}% of the 30-day median`}
      >
        <Ionicons name={icon} size={ICON_SIZE.sm} color={color} />
        <Text style={[styles.dealPillText, { color }]}>{label}</Text>
      </View>
      <Text style={styles.dealCaption}>
        Buying at {Math.round(ratio * 100)}% of the 30-day median
      </Text>
    </View>
  );
}

export default function BuyCompsScreen() {
  const router = useRouter();
  const tabs = useDealTabStore((s) => s.tabs);
  const updateTab = useDealTabStore((s) => s.updateTab);
  const activeTab = tabs[tabs.length - 1];
  const card = activeTab?.cardData;

  const [showEditModal, setShowEditModal] = useState(false);
  const [formPlayerName, setFormPlayerName] = useState("");
  const [formYear, setFormYear] = useState("");
  const [formManufacturer, setFormManufacturer] = useState("");
  const [formSetName, setFormSetName] = useState("");
  const [formVariation, setFormVariation] = useState("");
  const [formCardNumber, setFormCardNumber] = useState("");
  const [formGradingCompany, setFormGradingCompany] = useState("");
  const [formGrade, setFormGrade] = useState("");

  const [compsByGrade, setCompsByGrade] = useState<Record<string, { active: any[], sold30d: any[], sold7d: any[] }>>({});
  const [myslabsCompsByGrade, setMyslabsCompsByGrade] = useState<Record<string, { active: any[], sold30d: any[], sold7d: any[] }>>({});
  const [primaryLoading, setPrimaryLoading] = useState(false);
  const [selectedGradeKey, setSelectedGradeKey] = useState<string>("RAW");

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

  const isExisting = Boolean(card?.isExisting);
  const { data: inventoryItemData } = useInventoryItem(isExisting ? (card?.id ?? "") : "");
  const activeCard = (isExisting && inventoryItemData) ? { ...card, ...inventoryItemData, isExisting: true } : card;

  useEffect(() => {
    if (card) {
      setFormPlayerName(card.player_name || "");
      setFormYear(card.year ? String(card.year) : "");
      setFormManufacturer(card.manufacturer || "");
      setFormSetName(card.set_name || "");
      setFormVariation(card.variation || "");
      setFormCardNumber(card.card_number || "");
      setFormGradingCompany(card.grading?.company || "");
      setFormGrade(card.grading?.grade || "");
    }
  }, [card]);

  // Auto show Edit Details Modal on mount for new cards to extract details
  useEffect(() => {
    if (card && !isExisting) {
      setShowEditModal(true);
    }
  }, [card?.id, isExisting]);

  const fetchCompsForAllGrades = async (cardInfo: any) => {
    if (!cardInfo || cardInfo.isExisting) return;

    const initialGrade = cardInfo.grading?.grade || "RAW";
    setSelectedGradeKey(initialGrade);
    setPrimaryLoading(true);

    try {
      const primaryEbayQuery = buildGradeQuery(cardInfo, initialGrade);
      const primaryMyslabsQuery = buildGradeQuery(cardInfo, initialGrade);

      console.log(`[COMPS] Fetching primary grade (${initialGrade}) query: ${primaryEbayQuery}`);

      const { cardService } = await import("../../src/services/cardService");
      const [ebayRes, myslabsRes] = await Promise.all([
        cardService.getEbaySold(primaryEbayQuery, 50, activeTab?.variantId, initialGrade),
        cardService.getMyslabsSold(primaryMyslabsQuery, 50, activeTab?.variantId, initialGrade)
      ]);

      setCompsByGrade(prev => ({
        ...prev,
        [initialGrade]: {
          active: ebayRes.activeListings || [],
          sold30d: ebayRes.sold30d?.items || [],
          sold7d: ebayRes.sold7d?.items || [],
        }
      }));

      setMyslabsCompsByGrade(prev => ({
        ...prev,
        [initialGrade]: {
          active: myslabsRes.activeListings || [],
          sold30d: myslabsRes.sold30d?.items || [],
          sold7d: myslabsRes.sold7d?.items || [],
        }
      }));

      setPrimaryLoading(false);

      // Fetch other grades in the background
      const otherGrades = gradesList.filter(g => g !== initialGrade);
      for (const grade of otherGrades) {
        const ebayQ = buildGradeQuery(cardInfo, grade);
        const myslabsQ = buildGradeQuery(cardInfo, grade);

        Promise.all([
          cardService.getEbaySold(ebayQ, 50, activeTab?.variantId, grade),
          cardService.getMyslabsSold(myslabsQ, 50, activeTab?.variantId, grade)
        ]).then(([eRes, mRes]) => {
          setCompsByGrade(prev => ({
            ...prev,
            [grade]: {
              active: eRes.activeListings || [],
              sold30d: eRes.sold30d?.items || [],
              sold7d: eRes.sold7d?.items || [],
            }
          }));

          setMyslabsCompsByGrade(prev => ({
            ...prev,
            [grade]: {
              active: mRes.activeListings || [],
              sold30d: mRes.sold30d?.items || [],
              sold7d: mRes.sold7d?.items || [],
            }
          }));
        }).catch(err => {
          console.warn(`[COMPS] Background fetch failed for grade ${grade}:`, err);
        });
      }

    } catch (err) {
      console.error("[COMPS] Primary fetch failed:", err);
      setPrimaryLoading(false);
    }
  };

  // Run comps fetch if already confirmed (or when details saved)
  useEffect(() => {
    if (card && !isExisting && !showEditModal) {
      fetchCompsForAllGrades(card);
    }
  }, [card?.id, isExisting, showEditModal]);

  const handleSaveDetails = () => {
    const updatedCard = {
      ...card,
      player_name: formPlayerName,
      year: formYear,
      manufacturer: formManufacturer,
      set_name: formSetName,
      variation: formVariation,
      card_number: formCardNumber,
      grading: formGradingCompany || formGrade 
        ? { company: formGradingCompany, grade: formGrade, cert_number: card?.grading?.cert_number || "" } 
        : undefined,
    };

    updateTab(activeTab.id, { cardData: updatedCard });
    setShowEditModal(false);
    fetchCompsForAllGrades(updatedCard);
  };

  const [salesVisibleCount, setSalesVisibleCount] = useState(20);
  const [activeVisibleCount, setActiveVisibleCount] = useState(20);
  const [compsSourceTab, setCompsSourceTab] = useState<"ebay_sold" | "ebay_active" | "myslabs_sold" | "myslabs_active">("ebay_sold");

  const currentComps = compsByGrade[selectedGradeKey] || { active: [], sold30d: [], sold7d: [] };
  const currentMyslabsComps = myslabsCompsByGrade[selectedGradeKey] || { active: [], sold30d: [], sold7d: [] };

  let ebayActive = currentComps.active.map(i => ({ ...i, platform: "eBay", displayPrice: i.price?.value }));
  let myslabsActive = currentMyslabsComps.active.map(i => ({ ...i, platform: "MySlabs", displayPrice: i.price?.value ?? i.soldPrice?.value }));

  let ebaySold30 = currentComps.sold30d.map(i => ({ ...i, platform: "eBay" }));
  let myslabsSold30 = currentMyslabsComps.sold30d.map(i => ({ ...i, platform: "MySlabs" }));

  let ebaySold7 = currentComps.sold7d.map(i => ({ ...i, platform: "eBay" }));
  let myslabsSold7 = currentMyslabsComps.sold7d.map(i => ({ ...i, platform: "MySlabs" }));

  if (isExisting && activeCard) {
    try {
      let rawEbayActive = [];
      let rawMyslabsActive = [];
      let rawEbaySold = [];
      let rawMyslabsSold = [];

      if (typeof activeCard.ebay_active_listings === "string") rawEbayActive = JSON.parse(activeCard.ebay_active_listings);
      if (typeof activeCard.myslabs_active_listings === "string") rawMyslabsActive = JSON.parse(activeCard.myslabs_active_listings);
      if (typeof activeCard.ebay_sales_completed === "string") rawEbaySold = JSON.parse(activeCard.ebay_sales_completed);
      if (typeof activeCard.myslabs_sales_completed === "string") rawMyslabsSold = JSON.parse(activeCard.myslabs_sales_completed);

      const allActive = [...rawEbayActive, ...rawMyslabsActive];
      const allSold = [...rawEbaySold, ...rawMyslabsSold];

      ebayActive = allActive.filter(i => !i.platform || i.platform.toLowerCase() === 'ebay').map(i => ({ ...i, platform: 'eBay' }));
      myslabsActive = allActive.filter(i => i.platform && i.platform.toLowerCase() === 'myslabs').map(i => ({ ...i, platform: 'MySlabs' }));

      ebaySold30 = allSold.filter(i => !i.platform || i.platform.toLowerCase() === 'ebay').map(i => ({ ...i, platform: 'eBay' }));
      myslabsSold30 = allSold.filter(i => i.platform && i.platform.toLowerCase() === 'myslabs').map(i => ({ ...i, platform: 'MySlabs' }));
      
      ebaySold7 = ebaySold30;
      myslabsSold7 = myslabsSold30;
    } catch (e) {
      console.warn("Failed to parse cached DB listings", e);
    }
  }

  // Filter comps client-side by exact selected grade score
  const filteredEbayActive = filterCompsByGrade(ebayActive, selectedGradeKey);
  const filteredMyslabsActive = filterCompsByGrade(myslabsActive, selectedGradeKey);
  const filteredEbaySold30 = filterCompsByGrade(ebaySold30, selectedGradeKey);
  const filteredMyslabsSold30 = filterCompsByGrade(myslabsSold30, selectedGradeKey);
  const filteredEbaySold7 = filterCompsByGrade(ebaySold7, selectedGradeKey);
  const filteredMyslabsSold7 = filterCompsByGrade(myslabsSold7, selectedGradeKey);

  const allActiveItems = [...filteredEbayActive, ...filteredMyslabsActive].sort((a, b) => parseFloat(a.displayPrice ?? "0") - parseFloat(b.displayPrice ?? "0"));
  const activeItems = allActiveItems.slice(0, activeVisibleCount);

  const sold30 = [...filteredEbaySold30, ...filteredMyslabsSold30].sort((a, b) => new Date((b as any).endDate ?? 0).getTime() - new Date((a as any).endDate ?? 0).getTime()) as any[];
  const sold7 = [...filteredEbaySold7, ...filteredMyslabsSold7].sort((a, b) => new Date((b as any).endDate ?? 0).getTime() - new Date((a as any).endDate ?? 0).getTime()) as any[];

  // Analytical stats
  let median30 = calcMedian(sold30 as any);
  let median7 = calcMedian(sold7 as any);

  if (isExisting && activeCard?.current_market_value) {
    median30 = parseFloat(activeCard.current_market_value);
    median7 = median30;
  }
  const trend = median30 > 0 ? ((median7 - median30) / median30) * 100 : 0;
  const sparklineData = sold30
    .slice(0, 8)
    .map((i) => parseFloat(i.soldPrice?.value ?? "0"))
    .reverse();
  const maxSpark = Math.max(...sparklineData, 1);

  // Min / Max and date calculations for pricing metadata
  const priceValues = sold30.map(i => parseFloat(i.soldPrice?.value ?? "0")).filter(v => v > 0);
  const minPrice = priceValues.length ? Math.min(...priceValues) : 0;
  const maxPrice = priceValues.length ? Math.max(...priceValues) : 0;

  const dates = sold30.map(i => new Date(i.endDate)).filter(d => !isNaN(d.getTime()));
  const dateRangeStr = dates.length 
    ? `${safeFormatDate(Math.min(...dates.map(d => d.getTime())))} - ${safeFormatDate(Math.max(...dates.map(d => d.getTime())))}` 
    : "Last 30 Days";

  const isLoadingAll = !isExisting && primaryLoading;
  const isErrorAll = false;

  const headerPhoto: string | undefined =
    activeCard?.photos?.[0] ||
    (activeTab?.capturedPhoto ? `data:image/jpeg;base64,${activeTab.capturedPhoto}` : undefined);
  const cardMeta = [[card?.year, card?.set_name].filter(Boolean).join(" "), card?.variation || "Base"]
    .filter(Boolean)
    .join(" · ");
  const cardGradeLabel = card?.grading
    ? `${card.grading.company ?? ""} ${card.grading.grade ?? ""}`.trim() || "Raw"
    : "Raw";
  const selectedGradeLabel = gradeChipLabel(selectedGradeKey);

  const sourceTabs = [
    { id: "ebay_sold", label: "eBay sold", count: filteredEbaySold30.length },
    { id: "ebay_active", label: "eBay active", count: filteredEbayActive.length },
    { id: "myslabs_sold", label: "MySlabs sold", count: filteredMyslabsSold30.length },
    { id: "myslabs_active", label: "MySlabs active", count: filteredMyslabsActive.length },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <BuyStepHeader title="Comps" step={2} />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Card being bought */}
        <View style={styles.cardHeaderContainer}>
          <CardThumb uri={headerPhoto} width={56} />
          <View style={{ flex: 1 }}>
            <Text style={styles.cardName} numberOfLines={2}>
              {card?.player_name || "Unknown player"}
            </Text>
            {!!cardMeta && (
              <Text style={styles.cardMeta} numberOfLines={2}>
                {cardMeta}
              </Text>
            )}
            <View style={{ marginTop: 6 }}>
              <GradeBadge grade={cardGradeLabel} />
            </View>
          </View>
        </View>

        {/* Grade selector */}
        <View style={{ paddingHorizontal: 20 }}>
          <SectionLabel style={{ marginTop: 0 }}>Compare grades</SectionLabel>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
        >
          {gradesList.map((item) => {
            const isSelected = selectedGradeKey === item;
            return (
              <Tappable
                key={item}
                onPress={() => setSelectedGradeKey(item)}
                pressScale={0.94}
                hitSlop={CHIP_HIT_SLOP}
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={gradeChipLabel(item)}
                style={[styles.chip, isSelected && styles.chipSelected]}
              >
                <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                  {gradeChipLabel(item)}
                </Text>
              </Tappable>
            );
          })}
        </ScrollView>

        {/* Loading / error states */}
        {isLoadingAll && (
          <View style={{ paddingHorizontal: 20, marginTop: 20 }} accessibilityLabel="Loading comps">
            <Skeleton height={168} radius={RADIUS.lg} />
            <View style={{ marginTop: 16 }}>
              {Array.from({ length: 4 }).map((_, i) => (
                <SkeletonRow key={i} />
              ))}
            </View>
          </View>
        )}

        {isErrorAll && (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle-outline" size={ICON_SIZE.xl} color={COLORS.dangerText} />
            <Text style={styles.errorTitle}>Couldn't load comps</Text>
            <Text style={styles.errorText}>Check your connection and try again.</Text>
            <Button
              label="Try again"
              variant="secondary"
              size="sm"
              onPress={() => fetchCompsForAllGrades(card)}
              style={{ marginTop: 12 }}
            />
          </View>
        )}

        {!isLoadingAll && !isErrorAll && (
          <>
            {sold30.length > 0 ? (
              <>
                {/* Stats */}
                <FadeInView style={styles.avgBox}>
                  <Text style={styles.avgLabel}>Median sold · {selectedGradeLabel}</Text>
                  <Text style={styles.avgValue} accessibilityLabel={`Median sold price ${median30 > 0 ? formatMoney(median30) : "not available"}`}>
                    {median30 > 0 ? formatMoney(median30) : "—"}
                  </Text>
                  {median7 > 0 && median30 > 0 && (
                    <View style={styles.trendRow}>
                      <Ionicons
                        name={trend >= 0 ? "arrow-up" : "arrow-down"}
                        size={ICON_SIZE.sm}
                        color={trend >= 0 ? COLORS.success : COLORS.dangerText}
                      />
                      <Text style={[styles.trendText, { color: trend >= 0 ? COLORS.success : COLORS.dangerText }]}>
                        {formatPercent(Math.abs(trend), false)}
                      </Text>
                      <Text style={styles.trendCaption}>7-day vs 30-day median</Text>
                    </View>
                  )}

                  <View style={styles.statsDivider} />
                  <View style={styles.statsList}>
                    <View style={styles.statsRow}>
                      <Text style={styles.statsLabel}>Average price</Text>
                      <Text style={styles.statsValue}>
                        {formatMoney(sold30.reduce((acc, curr) => acc + parseFloat(curr.soldPrice?.value || "0"), 0) / sold30.length)}
                      </Text>
                    </View>
                    <View style={styles.statsRow}>
                      <Text style={styles.statsLabel}>Sales range</Text>
                      <Text style={styles.statsValue}>
                        {formatMoney(minPrice)} – {formatMoney(maxPrice)}
                      </Text>
                    </View>
                    <View style={styles.statsRow}>
                      <Text style={styles.statsLabel}>Verified sales</Text>
                      <Text style={styles.statsValue}>{sold30.length}</Text>
                    </View>
                    <View style={styles.statsRow}>
                      <Text style={styles.statsLabel}>Date range</Text>
                      <Text style={styles.statsValue}>{dateRangeStr}</Text>
                    </View>
                    <View style={styles.statsRow}>
                      <Text style={styles.statsLabel}>Sources</Text>
                      <Text style={styles.statsValue}>eBay and MySlabs</Text>
                    </View>
                  </View>
                </FadeInView>

                {/* Sparkline price trend */}
                {sparklineData.length > 0 && (
                  <View style={{ paddingHorizontal: 20 }}>
                    <SectionLabel style={{ marginTop: 0 }}>Recent sales</SectionLabel>
                    <View
                      style={styles.sparklineContainer}
                      accessibilityLabel={`Last ${sparklineData.length} sales, oldest to newest`}
                    >
                      {sparklineData.map((v, i) => (
                        <View key={i} style={{ flex: 1, alignItems: "center" }}>
                          <View
                            style={{
                              width: "100%",
                              height: Math.max((v / maxSpark) * 48, 4),
                              backgroundColor: i === sparklineData.length - 1 ? COLORS.primaryText : COLORS.border,
                              borderRadius: 3,
                            }}
                          />
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {/* Deal rating */}
                <DealRatingBadge buyPrice={activeTab?.price} avgComp={median30} />

                {/* Comp source selector */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginTop: 8 }}
                  contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
                >
                  {sourceTabs.map((tab) => {
                    const isActive = compsSourceTab === tab.id;
                    return (
                      <Tappable
                        key={tab.id}
                        onPress={() => setCompsSourceTab(tab.id as any)}
                        pressScale={0.94}
                        hitSlop={CHIP_HIT_SLOP}
                        accessibilityState={{ selected: isActive }}
                        accessibilityLabel={`${tab.label}, ${tab.count}`}
                        style={[styles.chip, isActive && styles.chipSelected]}
                      >
                        <Text style={[styles.chipText, isActive && styles.chipTextSelected]}>
                          {tab.label}
                        </Text>
                        <Text style={[styles.chipCount, isActive && styles.chipTextSelected]}>
                          {tab.count}
                        </Text>
                      </Tappable>
                    );
                  })}
                </ScrollView>

                {/* Listings */}
                <View style={{ paddingHorizontal: 20, marginTop: 12 }}>
                  {(() => {
                    let currentData: any[] = [];
                    if (compsSourceTab === "ebay_sold") {
                      currentData = filteredEbaySold30;
                    } else if (compsSourceTab === "ebay_active") {
                      currentData = filteredEbayActive;
                    } else if (compsSourceTab === "myslabs_sold") {
                      currentData = filteredMyslabsSold30;
                    } else if (compsSourceTab === "myslabs_active") {
                      currentData = filteredMyslabsActive;
                    }

                    if (currentData.length === 0) {
                      return (
                        <EmptyState
                          icon="search-outline"
                          title="No listings here"
                          message="Try another source or grade."
                        />
                      );
                    }

                    const isSold = compsSourceTab.includes("sold");
                    return (
                      <View style={styles.sectionCard}>
                        {currentData.slice(0, isSold ? salesVisibleCount : activeVisibleCount).map((sale, i) => {
                          const displayPrice = sale.soldPrice?.value ?? sale.price?.value ?? sale.displayPrice ?? "0";
                          const linkUrl = getListingUrl(sale);
                          const isEbay = sale.platform === "eBay";
                          return (
                            <FadeInView key={`comp-${compsSourceTab}-${sale.platform || ""}-${sale.itemId || ""}-${i}`} index={i}>
                              <Tappable
                                pressScale={linkUrl ? 0.98 : 1}
                                haptic={linkUrl ? "tap" : "none"}
                                accessibilityRole={linkUrl ? "link" : "text"}
                                accessibilityLabel={`${sale.title}, ${formatMoney(displayPrice)}, ${isSold ? `sold ${safeFormatDate(sale.endDate)}` : "active"}${sale.platform ? `, ${sale.platform}` : ""}`}
                                accessibilityHint={linkUrl ? "Opens the listing" : undefined}
                                onPress={() => {
                                  if (linkUrl) {
                                    Linking.openURL(linkUrl).catch(err => console.error("Could not open URL", err));
                                  }
                                }}
                                style={[
                                  styles.saleRow,
                                  i < currentData.length - 1 && styles.rowBorder,
                                ]}
                              >
                                <CardThumb uri={sale.image?.imageUrl} width={36} />
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.saleTitle} numberOfLines={2}>
                                    {sale.title}
                                  </Text>
                                  {!!sale.condition && (
                                    <Text style={styles.saleCondition} numberOfLines={1}>
                                      {sale.condition}
                                    </Text>
                                  )}
                                </View>
                                <View style={{ alignItems: "flex-end" }}>
                                  <Text style={styles.salePrice}>{formatMoney(displayPrice)}</Text>
                                  <Text style={styles.saleDate}>
                                    {isSold ? safeFormatDate(sale.endDate) : "Active"}
                                  </Text>
                                  {sale.platform && (
                                    <View style={[styles.platformBadge, isEbay ? styles.platformEbay : styles.platformMyslabs]}>
                                      <Text style={[styles.platformBadgeText, { color: isEbay ? COLORS.primaryText : COLORS.dangerText }]}>
                                        {sale.platform}
                                      </Text>
                                    </View>
                                  )}
                                </View>
                              </Tappable>
                            </FadeInView>
                          );
                        })}
                      </View>
                    );
                  })()}
                </View>
              </>
            ) : (
              /* No verified sales for this grade */
              <View style={styles.noDataWarningBox}>
                <Ionicons name="alert-circle-outline" size={ICON_SIZE.xl} color={COLORS.warning} />
                <Text style={styles.noDataWarningTitle}>No sales found for {selectedGradeLabel}</Text>
                <Text style={styles.noDataWarningText}>
                  We couldn't find recent verified sales of this card at this grade.
                </Text>
                <Text style={styles.noDataWarningSubtitle}>
                  Pick another grade above, or continue and enter a price yourself.
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Sticky action */}
      <BuyFooter>
        <Button
          label="Enter price"
          variant="buy"
          icon="arrow-forward"
          iconPosition="right"
          onPress={() => {
            if (activeTab?.id) {
              const bestMatchItem = activeItems.find((item) => item.image?.imageUrl);
              const bestMatchImageUrl = bestMatchItem?.image?.imageUrl;

              // Propagate the updated grade configuration down to the pricing/confirm workflows
              let updatedGrading = null;
              if (selectedGradeKey !== "RAW") {
                updatedGrading = {
                  company: card?.grading?.company || "PSA",
                  grade: selectedGradeKey,
                };
              }

              updateTab(activeTab.id, {
                cardData: {
                  ...card,
                  grading: updatedGrading,
                },
                ...(median30 > 0 ? { avgComp: median30, recentSales: filteredEbaySold30, myslabsRecentSales: filteredMyslabsSold30 } : { avgComp: 0 }),
                bestMatchImageUrl,
                activeListings: filteredEbayActive.length > 0 ? filteredEbayActive : undefined,
                myslabsActiveListings: filteredMyslabsActive.length > 0 ? filteredMyslabsActive : undefined,
              });
            }
            router.push("/buy/price");
          }}
        />
      </BuyFooter>

      {/* Edit details sheet */}
      <Modal
        visible={showEditModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowEditModal(false)}
      >
        <SafeAreaView style={styles.modalOverlay} edges={["top"]}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={{ maxHeight: "92%" }}
          >
            <View style={styles.modalContent}>
              <View style={styles.modalGrabber} />
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle} accessibilityRole="header">Card details</Text>
                <Tappable
                  onPress={() => setShowEditModal(false)}
                  style={styles.modalCancel}
                  accessibilityLabel="Cancel"
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </Tappable>
              </View>
              <Text style={styles.modalHint}>Check what the scan found. Comps search on these details.</Text>
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 32 }}
                keyboardShouldPersistTaps="handled"
              >
                <Text style={styles.inputLabel}>Player name</Text>
                <TextInput
                  style={styles.textInput}
                  value={formPlayerName}
                  onChangeText={setFormPlayerName}
                  placeholder="e.g. Zion Williamson"
                  placeholderTextColor={COLORS.textMuted}
                  selectionColor={COLORS.primaryText}
                />

                <View style={styles.inputRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.inputLabel}>Year</Text>
                    <TextInput
                      style={styles.textInput}
                      value={formYear}
                      onChangeText={setFormYear}
                      placeholder="e.g. 2019"
                      placeholderTextColor={COLORS.textMuted}
                      keyboardType="numeric"
                      selectionColor={COLORS.primaryText}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.inputLabel}>Card number</Text>
                    <TextInput
                      style={styles.textInput}
                      value={formCardNumber}
                      onChangeText={setFormCardNumber}
                      placeholder="e.g. 248"
                      placeholderTextColor={COLORS.textMuted}
                      selectionColor={COLORS.primaryText}
                    />
                  </View>
                </View>

                <Text style={styles.inputLabel}>Manufacturer</Text>
                <TextInput
                  style={styles.textInput}
                  value={formManufacturer}
                  onChangeText={setFormManufacturer}
                  placeholder="e.g. Panini"
                  placeholderTextColor={COLORS.textMuted}
                  selectionColor={COLORS.primaryText}
                />

                <Text style={styles.inputLabel}>Set name</Text>
                <TextInput
                  style={styles.textInput}
                  value={formSetName}
                  onChangeText={setFormSetName}
                  placeholder="e.g. Prizm"
                  placeholderTextColor={COLORS.textMuted}
                  selectionColor={COLORS.primaryText}
                />

                <Text style={styles.inputLabel}>Parallel or variation</Text>
                <TextInput
                  style={styles.textInput}
                  value={formVariation}
                  onChangeText={setFormVariation}
                  placeholder="e.g. Silver (or Base)"
                  placeholderTextColor={COLORS.textMuted}
                  selectionColor={COLORS.primaryText}
                />

                <View style={styles.inputRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.inputLabel}>Grading company</Text>
                    <TextInput
                      style={styles.textInput}
                      value={formGradingCompany}
                      onChangeText={setFormGradingCompany}
                      placeholder="e.g. PSA, BGS, SGC"
                      placeholderTextColor={COLORS.textMuted}
                      autoCapitalize="characters"
                      selectionColor={COLORS.primaryText}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.inputLabel}>Grade</Text>
                    <TextInput
                      style={styles.textInput}
                      value={formGrade}
                      onChangeText={setFormGrade}
                      placeholder="e.g. 10, 9.5, 9"
                      placeholderTextColor={COLORS.textMuted}
                      selectionColor={COLORS.primaryText}
                    />
                  </View>
                </View>

                <Button
                  label="Save details"
                  variant="buy"
                  onPress={handleSaveDetails}
                  style={{ marginTop: 24 }}
                />
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const CHIP_HIT_SLOP = { top: 4, bottom: 4, left: 4, right: 4 };

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  cardHeaderContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
    gap: 12,
  },
  cardName: { ...TYPE.title3, color: COLORS.text },
  cardMeta: { ...TYPE.footnote, color: COLORS.textSecondary, marginTop: 2 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { ...TYPE.footnote, fontWeight: "600", color: COLORS.textSecondary },
  chipCount: { ...TYPE.caption, ...TYPE.tabular, color: COLORS.textMuted },
  chipTextSelected: { color: COLORS.white },
  avgBox: {
    marginHorizontal: 20,
    marginTop: 20,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 20,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 20,
  },
  avgLabel: { ...TYPE.overline, color: COLORS.textMuted, marginBottom: 4 },
  avgValue: { ...TYPE.display, ...TYPE.tabular, color: COLORS.text },
  trendRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  trendText: { ...TYPE.footnote, ...TYPE.tabular, fontWeight: "600" },
  trendCaption: { ...TYPE.footnote, color: COLORS.textMuted, marginLeft: 4 },
  dealPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  dealPillText: { ...TYPE.subhead, fontWeight: "600" },
  dealCaption: { ...TYPE.caption, color: COLORS.textMuted, marginTop: 6 },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  saleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    minHeight: 64,
  },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  saleTitle: { ...TYPE.footnote, fontWeight: "500", color: COLORS.text },
  saleCondition: { ...TYPE.caption, color: COLORS.textMuted, marginTop: 4 },
  salePrice: { ...TYPE.subhead, ...TYPE.tabular, fontWeight: "600", color: COLORS.text },
  saleDate: { ...TYPE.caption, ...TYPE.tabular, color: COLORS.textMuted, marginTop: 2 },
  platformBadge: {
    borderRadius: RADIUS.xs,
    marginTop: 4,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  platformEbay: { backgroundColor: `${COLORS.primary}26` },
  platformMyslabs: { backgroundColor: `${COLORS.danger}26` },
  platformBadgeText: { ...TYPE.caption, fontWeight: "600" },
  errorBox: {
    marginHorizontal: 20,
    marginTop: 20,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 24,
    alignItems: "center",
  },
  errorTitle: { ...TYPE.headline, color: COLORS.text, marginTop: 8 },
  errorText: { ...TYPE.subhead, color: COLORS.textMuted, marginTop: 4, textAlign: "center" },
  statsDivider: {
    width: "100%",
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.border,
    marginVertical: 16,
  },
  statsList: {
    width: "100%",
    gap: 10,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  statsLabel: { ...TYPE.footnote, color: COLORS.textSecondary },
  statsValue: { ...TYPE.footnote, ...TYPE.tabular, fontWeight: "600", color: COLORS.text, flexShrink: 1, textAlign: "right" },
  noDataWarningBox: {
    marginHorizontal: 20,
    marginTop: 20,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  noDataWarningTitle: {
    ...TYPE.headline,
    color: COLORS.text,
    marginTop: 12,
    textAlign: "center",
  },
  noDataWarningText: {
    ...TYPE.subhead,
    color: COLORS.textSecondary,
    textAlign: "center",
    marginTop: 6,
  },
  noDataWarningSubtitle: {
    ...TYPE.footnote,
    color: COLORS.textMuted,
    textAlign: "center",
    marginTop: 8,
  },
  sparklineContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 4,
    height: 56,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    paddingHorizontal: 20,
    paddingTop: 8,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: COLORS.border,
  },
  modalGrabber: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.border,
    marginBottom: 8,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modalTitle: { ...TYPE.title3, color: COLORS.text },
  modalCancel: { minHeight: 44, minWidth: 44, justifyContent: "center", alignItems: "flex-end" },
  modalCancelText: { ...TYPE.callout, fontWeight: "600", color: COLORS.primaryText },
  modalHint: { ...TYPE.footnote, color: COLORS.textMuted, marginBottom: 8 },
  inputRow: { flexDirection: "row", gap: 12 },
  inputLabel: {
    ...TYPE.footnote,
    fontWeight: "600",
    color: COLORS.textSecondary,
    marginBottom: 6,
    marginTop: 12,
  },
  textInput: {
    ...TYPE.body,
    height: 48,
    backgroundColor: COLORS.background,
    color: COLORS.text,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
});
