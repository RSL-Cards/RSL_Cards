import { SafeAreaView } from "react-native-safe-area-context";
import { useState, useMemo } from "react";
import { View, Text, TextInput, StyleSheet, FlatList } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useDealTabStore } from "../../src/stores/dealTabStore";
import { useInventory } from "../../src/hooks/useCardScan";
import { Tappable } from "../../src/components/ui/Tappable";
import { IconButton } from "../../src/components/ui/IconButton";
import { CardThumb } from "../../src/components/ui/CardThumb";
import { GradeBadge } from "../../src/components/ui/GradeBadge";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { FadeInView } from "../../src/components/ui/FadeInView";
import { SkeletonRow } from "../../src/components/ui/Skeleton";
import { Button } from "../../src/components/ui/Button";
import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../../src/constants/theme";
import { BuyStepHeader } from "./_layout";

function gradeLabel(item: any): string {
  if (!item.grade_company || String(item.grade_company).toUpperCase() === "RAW") return "Raw";
  return `${item.grade_company} ${item.grade_value || ""}`.trim();
}

function metaLine(item: any): string {
  return [[item.year, item.set_name].filter(Boolean).join(" "), item.variation]
    .filter(Boolean)
    .join(" · ");
}

export default function AddExistingCardScreen() {
  const router = useRouter();
  const addTab = useDealTabStore((s) => s.addTab);
  const [query, setQuery] = useState("");

  const { data, isLoading, refetch, isRefetching } = useInventory({ limit: 100 });

  const inventoryItems = data?.items || [];

  const filteredItems = useMemo(() => {
    if (!query) return inventoryItems;
    return inventoryItems.filter(
      (c: any) =>
        (c.player_name?.toLowerCase() || "").includes(query.toLowerCase()) ||
        (c.set_name?.toLowerCase() || "").includes(query.toLowerCase())
    );
  }, [inventoryItems, query]);

  const handleSelectCard = (card: any) => {
    const grading =
      card.grade_company && card.grade_company !== "RAW"
        ? {
            company: card.grade_company,
            grade: card.grade_value || "",
            cert_number: card.cert_number || "",
          }
        : undefined;

    addTab({ 
      type: "buy", 
      step: 2, 
      isExisting: true,
      cardData: { 
        ...card, 
        grading 
      } 
    });
    router.push("/buy/comps");
  };

  const renderItem = ({ item, index }: { item: any; index: number }) => {
    const grade = gradeLabel(item);
    const meta = metaLine(item);
    return (
      <FadeInView index={index < 9 ? index : 0}>
        <Tappable
          style={styles.cardItem}
          onPress={() => handleSelectCard(item)}
          accessibilityLabel={`${item.player_name || "Unknown player"}, ${meta}, ${grade}`}
          accessibilityHint="Adds this card to the deal"
        >
          <CardThumb uri={item.photos?.[0]} width={44} />
          <View style={styles.cardInfo}>
            <Text style={styles.cardPlayer} numberOfLines={1}>
              {item.player_name || "Unknown player"}
            </Text>
            {!!meta && (
              <Text style={styles.cardMeta} numberOfLines={1}>
                {meta}
              </Text>
            )}
            <View style={{ marginTop: 6 }}>
              <GradeBadge grade={grade} />
            </View>
          </View>
          <Ionicons name="chevron-forward" size={ICON_SIZE.md} color={COLORS.textMuted} />
        </Tappable>
      </FadeInView>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <BuyStepHeader title="From inventory" step={1} leading="close" onLeadingPress={() => router.back()} />

      <View style={styles.content}>
        <Text style={styles.subtitle}>Pick a card you already own to add to this deal.</Text>

        <View style={styles.searchRow}>
          <Ionicons name="search-outline" size={ICON_SIZE.md} color={COLORS.textMuted} />
          <TextInput
            placeholder="Search player or set"
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            returnKeyType="search"
            selectionColor={COLORS.primaryText}
            accessibilityLabel="Search inventory"
          />
          {query.length > 0 && (
            <IconButton
              icon="close-circle"
              label="Clear search"
              size={ICON_SIZE.md}
              color={COLORS.textMuted}
              onPress={() => setQuery("")}
              style={{ marginRight: -10 }}
            />
          )}
        </View>

        {isLoading ? (
          <View style={styles.listContent}>
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonRow key={i} />
            ))}
          </View>
        ) : filteredItems.length === 0 ? (
          query ? (
            <EmptyState
              icon="search-outline"
              title="No matches"
              message={`Nothing in your inventory matches "${query}".`}
              action={<Button label="Clear search" variant="secondary" onPress={() => setQuery("")} />}
            />
          ) : (
            <EmptyState
              icon="albums-outline"
              title="No cards in inventory yet"
              message="Go back and scan the card to buy it."
            />
          )
        ) : (
          <FlatList
            data={filteredItems}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            onRefresh={refetch}
            refreshing={isRefetching}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: {
    flex: 1,
    paddingTop: 16,
  },
  subtitle: {
    ...TYPE.subhead,
    color: COLORS.textSecondary,
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 48,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    marginHorizontal: 20,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchInput: { ...TYPE.body, flex: 1, height: 48, color: COLORS.text },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  cardItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.surface,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: RADIUS.lg,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardInfo: {
    flex: 1,
  },
  cardPlayer: {
    ...TYPE.headline,
    color: COLORS.text,
  },
  cardMeta: {
    ...TYPE.footnote,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
});
