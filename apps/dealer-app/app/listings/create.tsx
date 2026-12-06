import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  Alert,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useInventory } from "../../src/hooks/useCardScan";
import { useAuthStore } from "../../src/stores/authStore";
import { apiClient } from "../../src/lib/apiClient";
import { Tappable } from "../../src/components/ui/Tappable";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { CardThumb } from "../../src/components/ui/CardThumb";
import { GradeBadge } from "../../src/components/ui/GradeBadge";
import { SectionLabel } from "../../src/components/ui/SectionLabel";
import { Skeleton } from "../../src/components/ui/Skeleton";
import { Button } from "../../src/components/ui/Button";
import { formatMoney, formatGradeKey } from "../../src/utils/format";

import { COLORS, TYPE, RADIUS, ICON_SIZE } from "../../src/constants/theme";
import { useEbayConnect } from "../../src/hooks/useEbayConnect";
const PLATFORM_DEFS = [
  {
    key: "ebay",
    label: "eBay",
    icon: "",
    feePct: 0.1285,
    flatFee: 0,
    color: COLORS.primaryText,
  },
  {
    key: "whatnot",
    label: "Whatnot",
    icon: "",
    feePct: 0.08,
    flatFee: 0,
    color: "#9B59B6",
  },
  {
    key: "tcgplayer",
    label: "TCGPlayer",
    icon: "",
    feePct: 0.1025,
    flatFee: 0,
    color: COLORS.success,
  },
  {
    key: "shopify",
    label: "Shopify",
    icon: "",
    feePct: 0.02,
    flatFee: 0,
    color: "#96BF48",
  },
  {
    key: "mercari",
    label: "Mercari",
    icon: "",
    feePct: 0.1,
    flatFee: 0,
    color: COLORS.dangerText,
  },
  {
    key: "facebook",
    label: "Facebook",
    icon: "",
    feePct: 0.05,
    flatFee: 0,
    color: "#1877F2",
  },
];

/** eBay's four wordmark colors, used only inside the eBay badge. */
const EBAY_LETTERS = [
  { ch: "e", color: "#E53238" },
  { ch: "b", color: "#0064D2" },
  { ch: "a", color: "#F5AF02" },
  { ch: "y", color: "#86B817" },
];

/** A small marketplace badge: the eBay wordmark, the Facebook logo, or a storefront in the brand color. */
function PlatformMark({ platformKey, color }: { platformKey: string; color: string }) {
  if (platformKey === "ebay") {
    return (
      <View style={[styles.platformMark, { backgroundColor: COLORS.white }]}>
        <Text style={styles.ebayWordmark} accessibilityElementsHidden importantForAccessibility="no">
          {EBAY_LETTERS.map((l) => (
            <Text key={l.ch} style={{ color: l.color }}>
              {l.ch}
            </Text>
          ))}
        </Text>
      </View>
    );
  }
  return (
    <View style={[styles.platformMark, { backgroundColor: COLORS.surfaceRaised }]}>
      <Ionicons
        name={platformKey === "facebook" ? "logo-facebook" : "storefront-outline"}
        size={ICON_SIZE.md}
        color={color}
      />
    </View>
  );
}

/** A pill choice chip: 36 tall, blue fill when selected. */
function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Tappable
      onPress={onPress}
      pressScale={0.95}
      accessibilityState={{ selected }}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, { color: selected ? COLORS.white : COLORS.textSecondary }]}>{label}</Text>
    </Tappable>
  );
}

export default function CreateListingScreen() {
  const router = useRouter();
  const { connect: connectEbay, isConnecting: isConnectingEbay } = useEbayConnect();
  const insets = useSafeAreaInsets();
  const { inventoryId } = useLocalSearchParams<{ inventoryId?: string }>();

  const { data: inventoryData, isLoading } = useInventory();
  const cards = inventoryData?.items ?? [];
  const userSellChannels = useAuthStore((s) => s.user?.sellChannels ?? []);

  // Mark a platform connected if user selected it during onboarding
  // Normalise to lowercase for comparison ("eBay" → "ebay")
  const PLATFORMS = PLATFORM_DEFS.map((p) => ({
    ...p,
    connected: userSellChannels.some(
      (ch) => ch.toLowerCase() === p.label.toLowerCase(),
    ),
  }));

  const [selectedCardId, setSelectedCardId] = useState<string | null>(
    inventoryId ?? null,
  );
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [condition, setCondition] = useState("USED_EXCELLENT");
  const [format, setFormat] = useState("FIXED_PRICE");
  const [isPublishing, setIsPublishing] = useState(false);

  // Pre-select the card passed in from inventory detail
  useEffect(() => {
    if (inventoryId) setSelectedCardId(inventoryId);
  }, [inventoryId]);

  const selectedCard = cards.find((c: any) => c.id === selectedCardId) ?? null;
  const numPrice = parseFloat(price) || 0;

  const connectedPlatforms = PLATFORMS.filter((p) => p.connected);
  const platformFeeData = connectedPlatforms
    .map((p) => {
      const fee = numPrice * p.feePct + p.flatFee;
      const net = numPrice - fee;
      return { ...p, fee, net };
    })
    .sort((a, b) => b.net - a.net);

  const togglePlatform = (key: string) => {
    setSelectedPlatforms((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const autoTitle = selectedCard
    ? [
        selectedCard.year,
        selectedCard.player_name,
        selectedCard.set_name,
        selectedCard.variation,
        formatGradeKey(selectedCard.grade_key, selectedCard),
      ]
        .filter(Boolean)
        .join(" ")
    : "";

  const handlePublish = async () => {
    if (!selectedCardId || !price || selectedPlatforms.length === 0) return;
    
    setIsPublishing(true);
    try {
      await apiClient.post("/v1/listings/publish-ebay", {
        inventoryId: selectedCardId,
        price: parseFloat(price),
        description,
        condition,
        format,
        platforms: selectedPlatforms,
      });

      Alert.alert("Listed!", "Your card has been listed successfully.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (error: any) {
      Alert.alert("Publish Failed", error.message || "Something went wrong.");
    } finally {
      setIsPublishing(false);
    }
  };

  const canPublish = !!selectedCard && !!price && selectedPlatforms.length > 0;

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <ScreenHeader title="List a card" leading="close" />

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        {/* Card selector */}
        <View style={styles.sectionPad}>
          <SectionLabel>Card</SectionLabel>
        </View>
        {isLoading ? (
          <View style={[styles.cardRow, { flexDirection: "row" }]}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} width={168} height={76} radius={RADIUS.md} />
            ))}
          </View>
        ) : cards.length === 0 ? (
          <Text style={[styles.helperText, styles.sectionPad]}>
            No cards in your inventory yet. Add a card first, then list it here.
          </Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.cardRow}
          >
            {cards.map((card: any) => {
              const isSelected = card.id === selectedCardId;
              return (
                <Tappable
                  key={card.id}
                  style={[
                    styles.cardTile,
                    isSelected && styles.cardTileSelected,
                  ]}
                  onPress={() => setSelectedCardId(card.id)}
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${card.player_name}, ${formatGradeKey(card.grade_key, card)}`}
                >
                  <CardThumb uri={card.photos?.[0]} width={40} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.cardTileName} numberOfLines={2}>
                      {card.player_name}
                    </Text>
                    <View style={{ marginTop: 6 }}>
                      <GradeBadge grade={formatGradeKey(card.grade_key, card)} />
                    </View>
                  </View>
                  {isSelected && (
                    <View style={styles.tileCheck}>
                      <Ionicons name="checkmark" size={ICON_SIZE.sm} color={COLORS.white} />
                    </View>
                  )}
                </Tappable>
              );
            })}
          </ScrollView>
        )}

        {/* Auto-title preview */}
        {autoTitle.length > 0 && (
          <View style={styles.sectionPad}>
            <SectionLabel>Listing title</SectionLabel>
            <View style={styles.titlePreview}>
              <Text style={styles.titlePreviewText}>{autoTitle}</Text>
            </View>
          </View>
        )}

        {/* Platforms */}
        <View style={styles.sectionPad}>
          <SectionLabel>Platforms</SectionLabel>
          <View style={{ gap: 8 }}>
            {PLATFORMS.filter((p) => p.connected).length === 0 ? (
              <Tappable
                style={styles.platformRow}
                onPress={connectEbay}
                disabled={isConnectingEbay}
                accessibilityLabel="No platforms connected. Connect eBay"
              >
                <View style={[styles.platformMark, { backgroundColor: COLORS.surfaceRaised }]}>
                  <Ionicons name="storefront-outline" size={ICON_SIZE.md} color={COLORS.textMuted} />
                </View>
                <Text style={[styles.platformLabel, { color: COLORS.textMuted }]}>
                  No platforms connected
                </Text>
                <Text style={styles.connectText}>Connect</Text>
                <Ionicons name="chevron-forward" size={ICON_SIZE.sm} color={COLORS.primaryText} />
              </Tappable>
            ) : (
              PLATFORMS.filter((p) => p.connected).map((p) => {
                const isSelected = selectedPlatforms.includes(p.key);
                return (
                  <Tappable
                    key={p.key}
                    style={[
                      styles.platformRow,
                      isSelected && styles.platformRowSelected,
                    ]}
                    onPress={() => togglePlatform(p.key)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isSelected }}
                    accessibilityLabel={p.label}
                  >
                    <PlatformMark platformKey={p.key} color={p.color} />
                    <Text style={styles.platformLabel}>{p.label}</Text>
                    <View
                      style={[
                        styles.checkbox,
                        isSelected && styles.checkboxSelected,
                      ]}
                    >
                      {isSelected && (
                        <Ionicons name="checkmark" size={ICON_SIZE.sm} color={COLORS.white} />
                      )}
                    </View>
                  </Tappable>
                );
              })
            )}
          </View>
        </View>

        {/* Price input */}
        <View style={styles.sectionPad}>
          <SectionLabel>Your price</SectionLabel>
          <View style={styles.priceInputWrapper}>
            <Text style={styles.priceDollar}>$</Text>
            <TextInput
              style={styles.priceInput}
              value={price}
              onChangeText={setPrice}
              placeholder="0.00"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="decimal-pad"
              accessibilityLabel="Your price in dollars"
            />
          </View>
        </View>

        {/* eBay specific details */}
        {selectedPlatforms.includes("ebay") && (
          <View style={styles.sectionPad}>
            <SectionLabel>Condition</SectionLabel>
            <View style={styles.chipWrap}>
              {[
                { label: "New", value: "NEW" },
                { label: "Used, excellent", value: "USED_EXCELLENT" },
                { label: "Used, poor", value: "USED_POOR" },
              ].map(c => (
                <Chip
                  key={c.value}
                  label={c.label}
                  selected={condition === c.value}
                  onPress={() => setCondition(c.value)}
                />
              ))}
            </View>

            <SectionLabel>Format</SectionLabel>
            <View style={styles.chipWrap}>
              {[
                { label: "Buy It Now", value: "FIXED_PRICE" },
                { label: "Auction", value: "AUCTION" },
              ].map(f => (
                <Chip
                  key={f.value}
                  label={f.label}
                  selected={format === f.value}
                  onPress={() => setFormat(f.value)}
                />
              ))}
            </View>

            <SectionLabel>Description</SectionLabel>
            <TextInput
              style={styles.descriptionInput}
              value={description}
              onChangeText={setDescription}
              placeholder="Condition notes, shipping details, anything a buyer should know"
              placeholderTextColor={COLORS.textMuted}
              multiline
              numberOfLines={4}
              accessibilityLabel="eBay listing description"
            />
          </View>
        )}

        {/* Fee comparison: only connected platforms */}
        {numPrice > 0 && connectedPlatforms.length > 0 && (
          <View style={styles.sectionPad}>
            <SectionLabel>Fee comparison</SectionLabel>
            <View style={styles.feeTable}>
              <View style={[styles.feeRow, styles.feeRowBorder, { minHeight: 36, paddingVertical: 8 }]}>
                <Text style={[styles.feeHeader, { flex: 1 }]}>Platform</Text>
                <Text style={[styles.feeHeader, styles.feeAmountCol]}>Fee</Text>
                <Text style={[styles.feeHeader, styles.feeNetCol]}>You get</Text>
              </View>
              {platformFeeData.map((p, i) => {
                const isBest = i === 0;
                return (
                  <View
                    key={p.key}
                    style={[
                      styles.feeRow,
                      i < platformFeeData.length - 1 && styles.feeRowBorder,
                    ]}
                  >
                    <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Text style={[styles.feePlatform, isBest && { color: COLORS.text }]}>
                        {p.label}
                      </Text>
                      {isBest && (
                        <View style={styles.bestBadge}>
                          <Text style={styles.bestBadgeText}>BEST</Text>
                        </View>
                      )}
                    </View>
                    <Text style={[styles.feeAmount, styles.feeAmountCol]}>-{formatMoney(p.fee)}</Text>
                    <Text style={[styles.feeNet, styles.feeNetCol, isBest && { color: COLORS.success }]}>
                      {formatMoney(p.net)}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Publish button */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Button
          label={
            canPublish
              ? `Publish on ${selectedPlatforms.length} platform${selectedPlatforms.length > 1 ? "s" : ""}`
              : "Select card, platform & price"
          }
          variant="primary"
          onPress={handlePublish}
          disabled={!canPublish}
          loading={isPublishing}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  sectionPad: { paddingHorizontal: 20 },
  helperText: { ...TYPE.footnote, color: COLORS.textMuted },

  cardRow: {
    paddingHorizontal: 20,
    gap: 8,
    paddingBottom: 4,
  },
  cardTile: {
    width: 168,
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTileSelected: { borderColor: COLORS.primary, backgroundColor: COLORS.surfaceRaised },
  cardTileName: { ...TYPE.footnote, fontWeight: "600", color: COLORS.text },
  tileCheck: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  titlePreview: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  titlePreviewText: { ...TYPE.subhead, color: COLORS.text },

  platformRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 60,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  platformRowSelected: { borderColor: COLORS.primary, backgroundColor: COLORS.surfaceRaised },
  platformMark: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  ebayWordmark: { fontSize: 15, lineHeight: 18, fontWeight: "700", letterSpacing: -0.6 },
  platformLabel: { ...TYPE.headline, flex: 1, color: COLORS.text },
  connectText: { ...TYPE.subhead, fontWeight: "600", color: COLORS.primaryText },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: RADIUS.xs,
    borderWidth: 2,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },

  priceInputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    height: 72,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 20,
  },
  priceDollar: {
    ...TYPE.title2,
    color: COLORS.textMuted,
    marginRight: 6,
  },
  priceInput: {
    flex: 1,
    height: 72,
    ...TYPE.tabular,
    fontSize: 34,
    fontWeight: "700",
    color: COLORS.text,
  },

  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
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

  descriptionInput: {
    ...TYPE.body,
    color: COLORS.text,
    minHeight: 120,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    textAlignVertical: "top",
  },

  feeTable: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  feeRow: { flexDirection: "row", alignItems: "center", minHeight: 48, paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  feeRowBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  feeHeader: { ...TYPE.caption, color: COLORS.textMuted },
  feeAmountCol: { width: 84, textAlign: "right" },
  feeNetCol: { width: 92, textAlign: "right" },
  bestBadge: {
    backgroundColor: COLORS.surfaceRaised,
    borderRadius: RADIUS.xs,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  bestBadgeText: { ...TYPE.caption, fontWeight: "700", letterSpacing: 0.4, color: COLORS.success },
  feePlatform: { ...TYPE.subhead, fontWeight: "600", color: COLORS.textSecondary },
  feeAmount: { ...TYPE.footnote, ...TYPE.tabular, color: COLORS.dangerText },
  feeNet: { ...TYPE.callout, ...TYPE.tabular, fontWeight: "700", color: COLORS.text },

  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
});
