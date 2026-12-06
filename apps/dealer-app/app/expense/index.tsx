import {
  View,
  Text,
  ScrollView,
  TextInput,
  StyleSheet,
  Alert,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useState, useCallback } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "../../src/components/ui/Button";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { Tappable } from "../../src/components/ui/Tappable";
import { SectionLabel } from "../../src/components/ui/SectionLabel";
import { COLORS, RADIUS, TYPE, ICON_SIZE } from "../../src/constants/theme";
import { haptics } from "../../src/lib/haptics";

import { useActiveDailyLog } from "../../src/hooks/useDashboard";
import { apiClient } from "../../src/lib/apiClient";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "../../src/stores/authStore";
import NetInfo from "@react-native-community/netinfo";
import { useSyncStore } from "../../src/stores/syncStore";

type IconName = keyof typeof Ionicons.glyphMap;

/** Common show-day costs. Tapping one fills the category field, which stays editable. */
const QUICK_CATEGORIES: { label: string; icon: IconName }[] = [
  { label: "Table fee", icon: "storefront-outline" },
  { label: "Parking", icon: "car-outline" },
  { label: "Shipping", icon: "cube-outline" },
  { label: "Supplies", icon: "file-tray-stacked-outline" },
  { label: "Grading", icon: "ribbon-outline" },
  { label: "Travel", icon: "airplane-outline" },
  { label: "Food", icon: "fast-food-outline" },
  { label: "Other", icon: "ellipsis-horizontal" },
];

/** One calm line saying which daily log the expense will land in. */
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

export default function ExpenseScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string; category?: string; amount?: string; description?: string }>();
  const isEditing = Boolean(params.id);

  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const { data: activeLog } = useActiveDailyLog();

  const [category, setCategory] = useState(params.category || "");
  const [amount, setAmount] = useState(params.amount || "");
  const [note, setNote] = useState(params.description || "");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!category || !amount) {
      haptics.warning();
      Alert.alert("Add a category and amount", "Both are needed to record an expense.");
      return;
    }

    if (!activeLog && !isEditing) {
      haptics.warning();
      Alert.alert(
        "No active daily log",
        "This expense will be recorded outside a daily log. Record it anyway, or open a daily log first?",
        [
          { text: "Open daily log", onPress: () => router.push("/(tabs)/") },
          { text: "Record anyway", onPress: () => processSubmit() }
        ]
      );
    } else {
      processSubmit();
    }
  };

  const processSubmit = async () => {
    setIsSubmitting(true);

    const payload = {
      category,
      amount: parseFloat(amount) || 0,
      description: note,
      dailyLogId: activeLog?.id || null,
    };

    try {
      const state = await NetInfo.fetch();
      if (!state.isConnected) {
        useSyncStore.getState().addPendingExpense(payload);
        haptics.success();
        Alert.alert("Saved offline", "This expense will sync when you're back online.", [
          { text: "OK", onPress: () => router.back() }
        ]);
        return;
      }

      if (isEditing && params.id) {
        await apiClient.patch(`/v1/analytics/expenses/${params.id}`, payload);
      } else {
        await apiClient.post("/v1/analytics/expenses", payload);
      }

      queryClient.invalidateQueries({ queryKey: ["analytics", "today-activity", userId] });
      queryClient.invalidateQueries({ queryKey: ["daily-logs"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-passbook"] });
      setIsSubmitting(false);
      haptics.success();
      Alert.alert(isEditing ? "Expense updated" : "Expense recorded", undefined, [
        { text: "OK", onPress: () => router.back() }
      ]);
    } catch (e: any) {
      setIsSubmitting(false);
      haptics.error();
      Alert.alert("Expense not saved", e?.message || "Could not save the expense. Try again.");
    }
  };

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  }, [queryClient]);

  const normalizedCategory = category.trim().toLowerCase();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        // The bottom bar already pads for the home indicator, which the keyboard covers.
        keyboardVerticalOffset={-insets.bottom}
      >
        <ScreenHeader title={isEditing ? "Edit expense" : "New expense"} leading="back" />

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
          {/* Category */}
          <SectionLabel>Category</SectionLabel>
          <View style={styles.chipRow}>
            {QUICK_CATEGORIES.map((c) => {
              const isSelected = normalizedCategory === c.label.toLowerCase();
              return (
                <Tappable
                  key={c.label}
                  pressScale={0.96}
                  onPress={() => setCategory(c.label)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                  accessibilityLabel={c.label}
                  style={[styles.chip, isSelected && styles.chipSelected]}
                >
                  <Ionicons
                    name={c.icon}
                    size={ICON_SIZE.sm}
                    color={isSelected ? COLORS.text : COLORS.textSecondary}
                  />
                  <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>{c.label}</Text>
                </Tappable>
              );
            })}
          </View>
          <TextInput
            style={[styles.input, { marginTop: 12 }]}
            placeholder="Or type a category"
            placeholderTextColor={COLORS.textMuted}
            value={category}
            onChangeText={setCategory}
            accessibilityLabel="Category"
          />

          {/* Amount */}
          <SectionLabel>Amount</SectionLabel>
          <View style={styles.moneyField}>
            <Text style={[styles.moneyPrefix, amount ? { color: COLORS.text } : null]}>$</Text>
            <TextInput
              style={styles.moneyInput}
              placeholder="0.00"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
              accessibilityLabel="Amount in dollars"
            />
          </View>

          {/* Note */}
          <SectionLabel>Note (optional)</SectionLabel>
          <TextInput
            style={styles.input}
            placeholder="Add details, like the show or vendor"
            placeholderTextColor={COLORS.textMuted}
            value={note}
            onChangeText={setNote}
            accessibilityLabel="Note"
          />
        </ScrollView>

        {/* Sticky action */}
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
          <Button
            label={isEditing ? "Update expense" : "Record expense"}
            onPress={handleSubmit}
            variant="primary"
            loading={isSubmitting}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scrollContent: { paddingHorizontal: 20, paddingBottom: 32 },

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
    marginBottom: 4,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  logDot: { width: 8, height: 8, borderRadius: 4 },
  logText: { ...TYPE.footnote, color: COLORS.textSecondary, flexShrink: 1 },
  logName: { color: COLORS.text, fontWeight: "600" },
  logAction: { ...TYPE.footnote, color: COLORS.primaryText, fontWeight: "600" },

  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipSelected: { backgroundColor: "rgba(37,99,235,0.15)", borderColor: COLORS.primary },
  chipText: { ...TYPE.subhead, fontWeight: "600", color: COLORS.textSecondary },
  chipTextSelected: { color: COLORS.text },

  input: {
    ...TYPE.body,
    height: 48,
    paddingHorizontal: 14,
    paddingVertical: 0,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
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
  moneyPrefix: { ...TYPE.body, color: COLORS.textMuted, marginRight: 4 },
  moneyInput: { ...TYPE.body, ...TYPE.tabular, flex: 1, height: 48, color: COLORS.text, paddingVertical: 0 },

  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: COLORS.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
});
