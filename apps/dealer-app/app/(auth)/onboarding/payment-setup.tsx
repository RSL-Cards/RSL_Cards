import { useRef, useState } from "react";
import { LayoutAnimation, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useOnboardingStore } from "../../../src/stores/onboardingStore";
import { useCompleteOnboarding } from "../../../src/hooks/useAuth";
import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../../../src/constants/theme";
import { Button } from "../../../src/components/ui/Button";
import { Tappable } from "../../../src/components/ui/Tappable";
import { FadeInView } from "../../../src/components/ui/FadeInView";
import { FooterStatus, OnboardingShell } from "../../../src/components/onboarding/OnboardingShell";
import { IconName } from "../../../src/components/onboarding/Selectables";
import { useReducedMotion } from "../../../src/lib/useReducedMotion";

type PaymentKey = "venmo" | "cashapp" | "zelle" | "paypal";

// Same icons and brand colors as Settings, so the two screens match.
const PLATFORMS: { key: PaymentKey; label: string; icon: IconName; color: string; placeholder: string }[] = [
  { key: "venmo", label: "Venmo", icon: "wallet-outline", color: "#008CFF", placeholder: "@handle" },
  { key: "cashapp", label: "Cash App", icon: "logo-usd", color: "#00D632", placeholder: "$cashtag" },
  { key: "zelle", label: "Zelle", icon: "card-outline", color: "#6C1CD1", placeholder: "Phone or email" },
  { key: "paypal", label: "PayPal", icon: "logo-paypal", color: "#003087", placeholder: "Email" },
];

function PaymentRow({
  platform,
  value,
  open,
  last,
  onToggle,
  onChange,
  onDone,
}: {
  platform: (typeof PLATFORMS)[number];
  value: string;
  open: boolean;
  last: boolean;
  onToggle: () => void;
  onChange: (v: string) => void;
  onDone: () => void;
}) {
  const filled = value.trim().length > 0;
  return (
    <View style={[styles.row, !last && styles.rowDivider]}>
      <Tappable
        onPress={onToggle}
        pressScale={0.98}
        style={styles.rowHead}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={filled ? `${platform.label}, ${value.trim()}, edit` : `Add ${platform.label}`}
      >
        <View style={[styles.badge, { backgroundColor: platform.color }]}>
          <Ionicons name={platform.icon} size={ICON_SIZE.md} color={COLORS.white} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowLabel}>{platform.label}</Text>
          <Text style={[styles.rowValue, filled && styles.rowValueFilled]} numberOfLines={1}>
            {filled ? value.trim() : "Not added"}
          </Text>
        </View>
        {filled && !open ? (
          <Ionicons name="checkmark-circle" size={ICON_SIZE.lg} color={COLORS.success} />
        ) : (
          <Text style={styles.action}>{open ? "Done" : "Add"}</Text>
        )}
      </Tappable>
      {open ? (
        <View style={styles.inputWrap}>
          <TextInput
            style={styles.input}
            autoFocus
            value={value}
            onChangeText={onChange}
            placeholder={platform.placeholder}
            placeholderTextColor={COLORS.textMuted}
            selectionColor={COLORS.primaryText}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType={platform.key === "paypal" ? "email-address" : "default"}
            returnKeyType="done"
            onSubmitEditing={onDone}
            accessibilityLabel={`${platform.label} handle`}
          />
        </View>
      ) : null}
    </View>
  );
}

export default function PaymentSetupScreen() {
  const reduced = useReducedMotion();
  const sports = useOnboardingStore((s) => s.sports);
  const sellChannels = useOnboardingStore((s) => s.sellChannels);
  const [handles, setHandles] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<PaymentKey | null>(null);
  const skipping = useRef(false);

  const { mutate: submit, isPending, error } = useCompleteOnboarding();

  const animate = () => {
    if (!reduced) LayoutAnimation.configureNext(LayoutAnimation.create(220, "easeInEaseOut", "opacity"));
  };

  const toggle = (key: PaymentKey) => {
    animate();
    setOpen((cur) => (cur === key ? null : key));
  };

  const added = PLATFORMS.filter((p) => handles[p.key]?.trim());

  const finish = (withPayments: boolean) => {
    skipping.current = !withPayments;
    const paymentMethods = withPayments ? added.map((p) => ({ type: p.key, handle: handles[p.key].trim() })) : [];
    submit({ sports, sellChannels, paymentMethods });
  };

  const status =
    added.length === 0
      ? "Optional. You can add these later in Settings."
      : `${added.length} payment ${added.length === 1 ? "app" : "apps"} added`;

  return (
    <OnboardingShell
      step={3}
      keyboard
      title="How do buyers pay you?"
      subtitle="Save the apps you take payment on, so they're ready when you make a sale."
      footer={
        <>
          {error ? (
            <View style={styles.errorRow} accessibilityLiveRegion="polite">
              <Ionicons name="alert-circle" size={ICON_SIZE.sm} color={COLORS.dangerText} />
              <Text style={styles.errorText}>
                {(error as any)?.response?.data?.message ||
                  "Couldn't save your setup. Check your connection and try again."}
              </Text>
            </View>
          ) : (
            <FooterStatus text={status} tone={added.length ? "active" : "muted"} />
          )}
          <Button
            label="Finish setup"
            icon="arrow-forward"
            iconPosition="right"
            variant="primary"
            size="lg"
            onPress={() => finish(true)}
            loading={isPending && !skipping.current}
            disabled={isPending}
          />
          {added.length === 0 ? (
            <Tappable onPress={() => finish(false)} disabled={isPending} style={styles.skipBtn}>
              <Text style={styles.skipText}>Skip for now</Text>
            </Tappable>
          ) : null}
        </>
      }
    >
      <FadeInView delay={80} offset={10}>
        <View style={styles.list}>
          {PLATFORMS.map((p, i) => (
            <PaymentRow
              key={p.key}
              platform={p}
              value={handles[p.key] || ""}
              open={open === p.key}
              last={i === PLATFORMS.length - 1}
              onToggle={() => toggle(p.key)}
              onChange={(v) => setHandles((prev) => ({ ...prev, [p.key]: v }))}
              onDone={() => {
                animate();
                setOpen(null);
              }}
            />
          ))}
        </View>
      </FadeInView>

      <FadeInView delay={200} style={styles.note}>
        <Ionicons name="lock-closed-outline" size={ICON_SIZE.sm} color={COLORS.textMuted} />
        <Text style={styles.noteText}>
          We only save your handles. RSL Cards never moves money or connects to these accounts.
        </Text>
      </FadeInView>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  list: {
    borderRadius: RADIUS.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  row: {
    backgroundColor: COLORS.surface,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  rowHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 68,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  badge: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: {
    ...TYPE.headline,
    color: COLORS.text,
  },
  rowValue: {
    ...TYPE.footnote,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  rowValueFilled: {
    color: COLORS.textSecondary,
  },
  action: {
    ...TYPE.headline,
    color: COLORS.primaryText,
    paddingHorizontal: 4,
  },
  inputWrap: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingLeft: 68,
  },
  input: {
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 12,
    color: COLORS.text,
    fontSize: 16,
  },
  note: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 16,
    paddingHorizontal: 4,
  },
  noteText: {
    ...TYPE.footnote,
    color: COLORS.textMuted,
    flex: 1,
  },
  skipBtn: {
    alignSelf: "center",
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 16,
    marginTop: -4,
  },
  skipText: {
    ...TYPE.subhead,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  errorText: {
    ...TYPE.footnote,
    color: COLORS.dangerText,
    flex: 1,
  },
});
