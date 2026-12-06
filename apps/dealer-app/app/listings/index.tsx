import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  FlatList,
} from "react-native";
import { useRouter } from "expo-router";
import { format } from "date-fns";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../../src/lib/apiClient";
import { Tappable } from "../../src/components/ui/Tappable";
import { IconButton } from "../../src/components/ui/IconButton";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { CardThumb } from "../../src/components/ui/CardThumb";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { FadeInView } from "../../src/components/ui/FadeInView";
import { SkeletonRow } from "../../src/components/ui/Skeleton";
import { Button } from "../../src/components/ui/Button";
import { formatMoney } from "../../src/utils/format";

import { COLORS, TYPE, RADIUS } from "../../src/constants/theme";
const PLATFORMS = ["All", "eBay", "Whatnot", "TCGPlayer", "Shopify"];

/** Marketplace brand colors, used only in their small source badges. */
const PLATFORM_COLORS: Record<string, string> = {
  eBay: "#E53238",
  Whatnot: "#9B59B6",
  TCGPlayer: COLORS.success,
  Shopify: "#96BF48",
};

export default function ListingsScreen() {
  const router = useRouter();
  const [selectedPlatform, setSelectedPlatform] = useState("All");

  const { data: listings = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["my-listings"],
    queryFn: async () => {
      const res = await apiClient.get("/v1/listings");
      return res.data;
    },
  });

  const filtered =
    selectedPlatform === "All"
      ? listings
      : listings.filter((l: any) => {
          const platforms = l.listed_platforms || ["eBay"];
          return platforms.includes(selectedPlatform.toLowerCase()) ||
                 platforms.includes(selectedPlatform);
        });

  const goToCreate = () => router.push("/listings/create");

  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader
        title="My listings"
        trailing={
          <IconButton icon="add" label="Create listing" color={COLORS.primaryText} onPress={goToCreate} />
        }
      />

      {/* Platform filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={styles.chipRow}
      >
        {PLATFORMS.map((p) => {
          const isActive = selectedPlatform === p;
          return (
            <Tappable
              key={p}
              style={[styles.filterChip, isActive && styles.filterChipActive]}
              onPress={() => setSelectedPlatform(p)}
              pressScale={0.95}
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={p === "All" ? "All platforms" : p}
            >
              <Text style={[styles.filterChipText, { color: isActive ? COLORS.white : COLORS.textSecondary }]}>
                {p}
              </Text>
            </Tappable>
          );
        })}
      </ScrollView>

      {isLoading ? (
        <View style={{ paddingHorizontal: 20 }} accessible accessibilityLabel="Loading listings">
          {[0, 1, 2, 3].map((i) => (
            <SkeletonRow key={i} />
          ))}
        </View>
      ) : (
        <FlatList
          data={filtered}
          onRefresh={refetch}
          refreshing={isRefetching}
          keyExtractor={(item: any) => item.id}
          renderItem={({ item, index }: any) => {
            const platform = "eBay"; // Currently eBay is primary
            const platformColor = PLATFORM_COLORS[platform] || COLORS.textSecondary;

            const listPrice = parseFloat(item.current_market_value ?? "0");
            const feeAmt = listPrice * 0.13; // Approx eBay fee 13%
            const netAmt = listPrice - feeAmt;

            const listedOn = (() => {
              const dateStr = item.updated_at || item.added_at;
              if (!dateStr) return "Recently";
              const d = new Date(dateStr);
              return !isNaN(d.getTime()) ? format(d, "MMM d") : "Recently";
            })();

            return (
              <FadeInView index={index}>
                <View style={styles.listingCard}>
                  <CardThumb uri={item.photos?.[0]} width={44} />

                  <View style={{ flex: 1, marginLeft: 12 }}>
                    {/* Name + platform */}
                    <View style={styles.row}>
                      <Text style={styles.playerName} numberOfLines={1}>
                        {item.player_name}
                      </Text>
                      <View style={[styles.platformBadge, { backgroundColor: platformColor }]}>
                        <Text style={styles.platformBadgeText}>{platform}</Text>
                      </View>
                    </View>

                    {/* Price breakdown */}
                    <View style={[styles.row, { marginTop: 10 }]}>
                      <View style={styles.priceBlock}>
                        <Text style={styles.priceBlockLabel}>List</Text>
                        <Text style={styles.priceBlockValue} numberOfLines={1}>
                          {formatMoney(listPrice)}
                        </Text>
                      </View>
                      <View style={styles.priceBlock}>
                        <Text style={styles.priceBlockLabel}>Est. fee</Text>
                        <Text style={[styles.priceBlockValue, { color: COLORS.dangerText }]} numberOfLines={1}>
                          -{formatMoney(feeAmt)}
                        </Text>
                      </View>
                      <View style={[styles.priceBlock, { alignItems: "flex-end" }]}>
                        <Text style={styles.priceBlockLabel}>Net</Text>
                        <Text style={[styles.priceBlockValue, { color: COLORS.success }]} numberOfLines={1}>
                          {formatMoney(netAmt)}
                        </Text>
                      </View>
                    </View>

                    {/* Status */}
                    <View style={[styles.row, { marginTop: 10 }]}>
                      <View style={styles.activeBadge}>
                        <View style={styles.activeDot} />
                        <Text style={styles.activeBadgeText}>Active</Text>
                      </View>
                      <Text style={styles.metaText}>Listed {listedOn}</Text>
                    </View>
                  </View>
                </View>
              </FadeInView>
            );
          }}
          contentContainerStyle={{ paddingTop: 4, paddingBottom: 48, flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            selectedPlatform === "All" ? (
              <EmptyState
                icon="pricetags-outline"
                title="No listings yet"
                message="List a card from your inventory to start selling."
                action={<Button label="Create listing" icon="add" onPress={goToCreate} />}
              />
            ) : (
              <EmptyState
                icon="pricetags-outline"
                title={`No ${selectedPlatform} listings`}
                message="Try another platform or show all listings."
                action={<Button label="Show all" variant="secondary" onPress={() => setSelectedPlatform("All")} />}
              />
            )
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  chipRow: {
    paddingHorizontal: 20,
    gap: 8,
    paddingTop: 4,
    paddingBottom: 16,
    alignItems: "center",
  },
  filterChip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: RADIUS.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterChipText: { ...TYPE.subhead, fontWeight: "600" },
  listingCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    marginHorizontal: 20,
    marginBottom: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  playerName: { ...TYPE.headline, flex: 1, color: COLORS.text },
  platformBadge: { borderRadius: RADIUS.xs, paddingHorizontal: 6, paddingVertical: 1 },
  platformBadgeText: { ...TYPE.caption, fontWeight: "600", color: COLORS.white },
  priceBlock: { flex: 1 },
  priceBlockLabel: { ...TYPE.caption, color: COLORS.textMuted },
  priceBlockValue: {
    ...TYPE.callout,
    ...TYPE.tabular,
    fontWeight: "600",
    color: COLORS.text,
    marginTop: 1,
  },
  activeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.success },
  activeBadgeText: { ...TYPE.caption, color: COLORS.success },
  metaText: { ...TYPE.caption, flex: 1, color: COLORS.textMuted, textAlign: "right" },
});
