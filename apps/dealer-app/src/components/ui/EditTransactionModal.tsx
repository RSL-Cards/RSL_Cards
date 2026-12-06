import React, { useState, useEffect } from "react";
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
  TextInput,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../lib/apiClient";
import { useAuthStore } from "../../stores/authStore";
import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../../constants/theme";
import { Button } from "./Button";
import { IconButton } from "./IconButton";
import { Tappable } from "./Tappable";

export interface TransactionToEdit {
  id: string;
  type: "buy" | "sell" | "trade" | "expense";
  playerName?: string;
  description?: string;
  price?: string | number;
  amount?: string | number;
  paymentMethod?: string;
  channel?: string;
}

interface EditTransactionModalProps {
  visible: boolean;
  transaction: TransactionToEdit | null;
  onClose: () => void;
  onSuccess?: () => void;
}

import { PAYMENT_METHODS, TRANSACTION_CHANNELS } from "../../constants/transactionOptions";

const TYPE_LABEL: Record<TransactionToEdit["type"], string> = {
  buy: "purchase",
  sell: "sale",
  trade: "trade",
  expense: "expense",
};

/** Selectable option chip: neutral, or blue tint + blue border when picked. */
function OptionChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Tappable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipActive]}
      pressScale={0.96}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
    >
      <Text style={[styles.chipText, selected && styles.chipTextActive]}>{label}</Text>
    </Tappable>
  );
}

function FieldInput(props: React.ComponentProps<typeof TextInput>) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      {...props}
      placeholderTextColor={COLORS.textMuted}
      selectionColor={COLORS.primaryText}
      onFocus={(e) => {
        setFocused(true);
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        props.onBlur?.(e);
      }}
      style={[styles.input, focused && styles.inputFocused, props.style]}
    />
  );
}

export const EditTransactionModal: React.FC<EditTransactionModalProps> = ({
  visible,
  transaction,
  onClose,
  onSuccess,
}) => {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);

  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [channel, setChannel] = useState("card_show");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (transaction) {
      setTitle(transaction.playerName || transaction.description || "");
      const rawAmt = transaction.amount ?? transaction.price ?? "0";
      setAmount(String(Math.abs(parseFloat(String(rawAmt)) || 0)));
      setPaymentMethod(transaction.paymentMethod || "cash");
      setChannel(transaction.channel || "card_show");
    }
  }, [transaction]);

  if (!transaction) return null;

  const isExpense = transaction.type === "expense";

  const handleSave = async () => {
    if (!amount || isNaN(parseFloat(amount))) {
      Alert.alert("Validation Error", "Please enter a valid amount.");
      return;
    }

    setIsSaving(true);
    try {
      if (isExpense) {
        await apiClient.patch(`/v1/analytics/expenses/${transaction.id}`, {
          category: title || "General",
          amount: parseFloat(amount),
          description: title || undefined,
        });
      } else {
        await apiClient.patch(`/v1/transactions/${transaction.id}`, {
          playerName: title,
          price: parseFloat(amount),
          amount: parseFloat(amount),
          paymentMethod,
          channel,
        });
      }

      if (userId) {
        await queryClient.invalidateQueries({ queryKey: ["analytics", "today-activity", userId] });
        await queryClient.invalidateQueries({ queryKey: ["analytics", "daily", userId] });
        await queryClient.invalidateQueries({ queryKey: ["daily-logs", "active", userId] });
        await queryClient.invalidateQueries({ queryKey: ["daily-logs", "list", userId] });
        await queryClient.invalidateQueries({ queryKey: ["transactions", userId] });
      }

      if (onSuccess) onSuccess();
      onClose();
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Failed to update transaction.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button">
          <Pressable style={styles.modalCard} onPress={() => {}} accessible={false}>
            <View style={styles.headerRow}>
              <Text style={styles.title} accessibilityRole="header">
                Edit {TYPE_LABEL[transaction.type] ?? "entry"}
              </Text>
              <IconButton
                icon="close"
                label="Close"
                onPress={onClose}
                color={COLORS.textSecondary}
                size={ICON_SIZE.md}
              />
            </View>

            <ScrollView
              style={{ maxHeight: 420 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Title / Description */}
              <Text style={[styles.fieldLabel, { marginTop: 4 }]}>
                {isExpense ? "Category or note" : "Player or card"}
              </Text>
              <FieldInput
                value={title}
                onChangeText={setTitle}
                placeholder={isExpense ? "e.g. Table fee" : "e.g. Luka Doncic PSA 10"}
                accessibilityLabel={isExpense ? "Category or note" : "Player or card"}
              />

              {/* Amount */}
              <Text style={styles.fieldLabel}>Amount</Text>
              <View>
                <View pointerEvents="none" style={styles.currencyPrefix}>
                  <Text style={styles.currencyText}>$</Text>
                </View>
                <FieldInput
                  value={amount}
                  onChangeText={setAmount}
                  keyboardType="numeric"
                  placeholder="0.00"
                  accessibilityLabel="Amount in dollars"
                  style={{ paddingLeft: 30, fontVariant: ["tabular-nums"] }}
                />
              </View>

              {!isExpense && (
                <>
                  {/* Payment Method */}
                  <Text style={styles.fieldLabel}>Payment method</Text>
                  <View style={styles.chipRow}>
                    {PAYMENT_METHODS.map((pm) => (
                      <OptionChip
                        key={pm.key}
                        label={pm.label}
                        selected={paymentMethod === pm.key}
                        onPress={() => setPaymentMethod(pm.key)}
                      />
                    ))}
                  </View>

                  {/* Sales Channel */}
                  <Text style={styles.fieldLabel}>Where</Text>
                  <View style={styles.chipRow}>
                    {TRANSACTION_CHANNELS.map((ch) => (
                      <OptionChip
                        key={ch.key}
                        label={ch.label}
                        selected={channel === ch.key}
                        onPress={() => setChannel(ch.key)}
                      />
                    ))}
                  </View>
                </>
              )}
            </ScrollView>

            <View style={styles.actionsRow}>
              <Button
                label="Cancel"
                variant="secondary"
                onPress={onClose}
                style={{ flex: 1 }}
              />
              <Button
                label="Save Changes"
                variant="primary"
                onPress={handleSave}
                loading={isSaving}
                style={{ flex: 1 }}
              />
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    paddingTop: 12,
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
    marginRight: -10,
  },
  title: {
    ...TYPE.title3,
    color: COLORS.text,
    flexShrink: 1,
  },
  fieldLabel: {
    ...TYPE.overline,
    color: COLORS.textMuted,
    marginTop: 16,
    marginBottom: 8,
  },
  input: {
    height: 48,
    backgroundColor: COLORS.background,
    color: COLORS.text,
    paddingHorizontal: 14,
    paddingVertical: 0,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    fontSize: 16,
  },
  inputFocused: {
    borderColor: COLORS.textSecondary,
  },
  currencyPrefix: {
    position: "absolute",
    left: 14,
    top: 0,
    bottom: 0,
    justifyContent: "center",
    zIndex: 1,
  },
  currencyText: {
    fontSize: 16,
    color: COLORS.textMuted,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: "rgba(37,99,235,0.16)",
    borderColor: COLORS.primary,
  },
  chipText: {
    ...TYPE.footnote,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: COLORS.text,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 24,
  },
});
