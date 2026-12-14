import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useState } from 'react'
import { View, Text, StyleSheet, ScrollView } from 'react-native'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useDealTabStore } from '../../src/stores/dealTabStore'
import { ScreenHeader } from '../../src/components/ui/ScreenHeader'
import { Tappable } from '../../src/components/ui/Tappable'
import { SectionLabel } from '../../src/components/ui/SectionLabel'
import { FadeInView } from '../../src/components/ui/FadeInView'
import { Button } from '../../src/components/ui/Button'
import { haptics } from '../../src/lib/haptics'

import { PAYMENT_METHODS, TRANSACTION_CHANNELS } from '../../src/constants/transactionOptions'
import { useLastPayment } from '../../src/lib/lastPayment'

import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../../src/constants/theme";

const STEP = 3
const TOTAL_STEPS = 4

type IconName = keyof typeof Ionicons.glyphMap

function StepProgress({ step, total }: { step: number; total: number }) {
  const pct = `${(step / total) * 100}%` as `${number}%`
  return (
    <View
      style={styles.progressWrap}
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${step} of ${total}`}
      accessibilityValue={{ min: 0, max: total, now: step }}
    >
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: pct }]} />
      </View>
      <Text style={styles.progressCaption}>
        Step {step} of {total}
      </Text>
    </View>
  )
}

/** A 48pt selectable chip. Selected = brand red border and tint (the SELL color). */
function SelectChip({
  label,
  icon,
  selected,
  note,
  onPress,
}: {
  label: string
  icon: IconName
  selected: boolean
  note?: string
  onPress: () => void
}) {
  return (
    <Tappable
      onPress={onPress}
      pressScale={0.96}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={note ? `${label}, ${note}` : label}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Ionicons name={icon} size={ICON_SIZE.md} color={selected ? COLORS.text : COLORS.textSecondary} />
      <Text style={[styles.chipText, selected && styles.chipTextSelected]} numberOfLines={1}>
        {label}
      </Text>
      {!!note && <Text style={styles.chipNote}>{note}</Text>}
    </Tappable>
  )
}

function MockQRCode() {
  const rows = Array.from({ length: 7 })
  const cells = Array.from({ length: 7 })
  return (
    <View style={styles.qrContainer}>
      <Text style={styles.qrLabel}>Scan to pay</Text>
      <View style={styles.qrFrame}>
        <View style={styles.qrGrid}>
          {rows.map((_, r) =>
            cells.map((_, c) => (
              <View
                key={`${r}-${c}`}
                style={[
                  styles.qrCell,
                  { backgroundColor: (r + c) % 2 === 0 ? COLORS.white : COLORS.black },
                ]}
              />
            ))
          )}
        </View>
      </View>
      <Text style={styles.qrSubLabel}>Show this code to the buyer</Text>
    </View>
  )
}

export default function SellPaymentScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const [selected, setSelected] = useState<string | null>('cash')
  const [selectedChannel, setSelectedChannel] = useState<string | null>('card_show')
  const [received, setReceived] = useState(false)
  const lastPayment = useLastPayment('sell')
  const tabs = useDealTabStore((s) => s.tabs)
  const updateTab = useDealTabStore((s) => s.updateTab)
  const activeTab = tabs[tabs.length - 1]

  const isDigital = selected ? PAYMENT_METHODS.find(m => m.key === selected)?.digital : false
  const canContinue = !!selected && !!selectedChannel

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Sell" subtitle="Payment" leading="back" />
      <StepProgress step={STEP} total={TOTAL_STEPS} />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Payment Method */}
        <SectionLabel>Payment method</SectionLabel>
        <View style={styles.chipWrap}>
          {PAYMENT_METHODS.map(m => (
            <SelectChip
              key={m.key}
              label={m.label}
              icon={m.icon as IconName}
              selected={selected === m.key}
              note={m.key === lastPayment ? 'Last used' : undefined}
              onPress={() => {
                setSelected(m.key)
                setReceived(false)
              }}
            />
          ))}
        </View>

        {/* Selling Channel / Source */}
        <SectionLabel>Where you sold it</SectionLabel>
        <View style={styles.chipWrap}>
          {TRANSACTION_CHANNELS.map(c => (
            <SelectChip
              key={c.key}
              label={c.label}
              icon={c.icon as IconName}
              selected={selectedChannel === c.key}
              onPress={() => setSelectedChannel(c.key)}
            />
          ))}
        </View>

        {/* QR code for digital payments */}
        {selected && isDigital && !received && (
          <FadeInView style={{ marginTop: 24 }}>
            <MockQRCode />
            <Tappable
              style={styles.receivedBtn}
              haptic="none"
              onPress={() => {
                haptics.success()
                setReceived(true)
              }}
              accessibilityLabel="Mark payment received"
            >
              <Ionicons name="checkmark-circle-outline" size={ICON_SIZE.md} color={COLORS.success} />
              <Text style={styles.receivedBtnText}>Payment received</Text>
            </Tappable>
          </FadeInView>
        )}

        {received && (
          <FadeInView style={styles.receivedConfirm}>
            <Ionicons name="checkmark-circle" size={ICON_SIZE.lg} color={COLORS.success} />
            <Text style={styles.receivedConfirmText}>Payment confirmed</Text>
          </FadeInView>
        )}
      </ScrollView>

      {/* Sticky action */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
        <Button
          label="Continue"
          variant="primary"
          disabled={!canContinue}
          onPress={() => {
            if (activeTab?.id && selected && selectedChannel) {
              updateTab(activeTab.id, { paymentMethod: selected, channel: selectedChannel })
            }
            router.push('/sell/confirm')
          }}
        />
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },

  progressWrap: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 12, gap: 6 },
  progressTrack: { height: 4, borderRadius: 2, backgroundColor: COLORS.surfaceRaised, overflow: 'hidden' },
  progressFill: { height: 4, borderRadius: 2, backgroundColor: COLORS.brand },
  progressCaption: { ...TYPE.caption, ...TYPE.tabular, color: COLORS.textMuted },

  content: { flex: 1, paddingHorizontal: 20 },
  scrollContent: { paddingBottom: 24 },

  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipSelected: { borderColor: COLORS.brand, backgroundColor: 'rgba(232,0,28,0.12)' },
  chipText: { ...TYPE.subhead, fontWeight: '600', color: COLORS.textSecondary },
  chipTextSelected: { color: COLORS.text },
  chipNote: { ...TYPE.caption, color: COLORS.textMuted },

  qrContainer: {
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  qrLabel: { ...TYPE.overline, color: COLORS.textMuted, marginBottom: 16 },
  qrFrame: { padding: 8, backgroundColor: COLORS.white, borderRadius: RADIUS.sm },
  qrGrid: { flexDirection: 'row', flexWrap: 'wrap', width: 140, height: 140 },
  qrCell: { width: 20, height: 20 },
  qrSubLabel: { ...TYPE.footnote, color: COLORS.textSecondary, marginTop: 16 },
  receivedBtn: {
    marginTop: 12,
    height: 48,
    flexDirection: 'row',
    gap: 8,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(34,197,94,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.4)',
  },
  receivedBtnText: { ...TYPE.headline, color: COLORS.success },
  receivedConfirm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(34,197,94,0.1)',
    borderRadius: RADIUS.md,
    padding: 16,
    marginTop: 24,
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.3)',
  },
  receivedConfirmText: { ...TYPE.headline, color: COLORS.success },

  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: COLORS.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
})
