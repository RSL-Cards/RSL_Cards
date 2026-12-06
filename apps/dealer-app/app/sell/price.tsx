import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useState } from 'react'
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native'
import { useRouter } from 'expo-router'
import { useDealTabStore } from '../../src/stores/dealTabStore'
import { ScreenHeader } from '../../src/components/ui/ScreenHeader'
import { Tappable } from '../../src/components/ui/Tappable'
import { CardThumb } from '../../src/components/ui/CardThumb'
import { GradeBadge } from '../../src/components/ui/GradeBadge'
import { SectionLabel } from '../../src/components/ui/SectionLabel'
import { FadeInView } from '../../src/components/ui/FadeInView'
import { Button } from '../../src/components/ui/Button'
import { formatMoneyShort, formatPercent, formatSignedMoney } from '../../src/utils/format'

import { COLORS, RADIUS, TYPE } from "../../src/constants/theme";

const STEP = 2
const TOTAL_STEPS = 4
const SIDE = 20
const GAP = 8

const QUICK_PRICES = [5, 10, 25, 50, 75, 100, 150, 200, 250, 300, 500, 1000]

/** "PSA 10", "BGS 9.5" or "Raw", preferring the explicit company/value fields. */
function gradeLabel(card: any): string {
  const company = card?.grade_company ?? card?.gradeCompany
  const value = card?.grade_value ?? card?.gradeValue
  if (company && value && String(company).toUpperCase() !== 'RAW') return `${company} ${value}`
  const key = card?.grade_key ?? card?.gradeKey
  return key ? String(key).replace(/_/g, ' ') : 'Raw'
}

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

export default function SellPriceScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width: screenWidth } = useWindowDimensions()
  const [priceInput, setPriceInput] = useState<string>("")
  const selectedPrice = priceInput ? parseInt(priceInput, 10) || null : null
  const tabs = useDealTabStore((s) => s.tabs)
  const updateTab = useDealTabStore((s) => s.updateTab)
  const activeTab = tabs[tabs.length - 1]
  const card = activeTab?.cardData

  const costBasis = parseFloat(card?.cost_basis ?? card?.costBasis ?? '0')
  const avgComp = parseFloat(card?.current_market_value ?? card?.currentMarketValue ?? '0')

  const profit = selectedPrice ? selectedPrice - costBasis : null
  const profitPct = profit && costBasis > 0 ? Math.round((profit / costBasis) * 100) : null

  const tileWidth = (screenWidth - SIDE * 2 - GAP * 2) / 3
  const photo = activeTab?.capturedPhoto || card?.photos?.[0]
  const meta = card ? [card.year, card.set_name || card.setName].filter(Boolean).join(' · ') : ''

  const handleContinue = () => {
    if (activeTab?.id && selectedPrice) {
      updateTab(activeTab.id, { price: selectedPrice, avgComp: avgComp || undefined })
    }
    router.push('/sell/payment')
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        // The bottom bar already pads for the home indicator, which the keyboard covers.
        keyboardVerticalOffset={-insets.bottom}
      >
        <ScreenHeader title="Sell" subtitle="Set price" leading="back" />
        <StepProgress step={STEP} total={TOTAL_STEPS} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {/* Selected card */}
          {card && (
            <FadeInView style={styles.cardRow}>
              <CardThumb uri={photo} width={44} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.cardName} numberOfLines={1}>
                  {card.player_name || card.playerName || "Selected card"}
                </Text>
                <View style={styles.cardMetaLine}>
                  <GradeBadge grade={gradeLabel(card)} />
                  {!!meta && (
                    <Text style={styles.cardMeta} numberOfLines={1}>
                      {meta}
                    </Text>
                  )}
                </View>
              </View>
            </FadeInView>
          )}

          {/* Price entry */}
          <View style={styles.priceBlock}>
            <View style={styles.priceRow}>
              <Text style={[styles.priceText, { color: priceInput ? COLORS.text : COLORS.textMuted }]}>$</Text>
              <TextInput
                style={[styles.priceText, styles.priceInput]}
                placeholder="0"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="number-pad"
                value={priceInput}
                onChangeText={setPriceInput}
                maxLength={6}
                autoFocus
                accessibilityLabel="Sale price in dollars"
              />
            </View>

            <View style={styles.refRow}>
              {avgComp > 0 && (
                <View style={styles.refPill}>
                  <Text style={styles.refLabel}>Market</Text>
                  <Text style={styles.refValue}>{formatMoneyShort(avgComp)}</Text>
                </View>
              )}
              <View style={styles.refPill}>
                <Text style={styles.refLabel}>Cost</Text>
                <Text style={styles.refValue}>{formatMoneyShort(costBasis)}</Text>
              </View>
            </View>

            {profit != null && (
              <View
                style={[
                  styles.profitPill,
                  profit >= 0 ? styles.profitPillGain : styles.profitPillLoss,
                ]}
                accessibilityLabel={`${profit >= 0 ? 'Profit' : 'Loss'} ${formatSignedMoney(profit, false)}`}
              >
                <Text style={[styles.profitText, { color: profit >= 0 ? COLORS.success : COLORS.dangerText }]}>
                  {formatSignedMoney(profit, false)}
                  {profitPct != null ? `  ·  ${formatPercent(profitPct)}` : ''}
                </Text>
              </View>
            )}
          </View>

          {/* Quick price grid */}
          <View style={{ paddingHorizontal: SIDE }}>
            <SectionLabel>Quick pick</SectionLabel>
          </View>
          <View style={styles.priceGrid}>
            {QUICK_PRICES.map(p => {
              const isSelected = selectedPrice === p
              return (
                <Tappable
                  key={p}
                  pressScale={0.95}
                  style={[styles.priceTile, isSelected && styles.priceTileSelected, { width: tileWidth }]}
                  onPress={() => setPriceInput(selectedPrice === p ? "" : p.toString())}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                  accessibilityLabel={formatMoneyShort(p)}
                >
                  <Text style={[styles.priceTileText, isSelected && styles.priceTileTextSelected]}>
                    {formatMoneyShort(p)}
                  </Text>
                  {p > costBasis && (
                    <Text style={[styles.priceTileGain, isSelected && { color: COLORS.textSecondary }]}>
                      {formatSignedMoney(p - costBasis)}
                    </Text>
                  )}
                </Tappable>
              )
            })}
          </View>
        </ScrollView>

        {/* Sticky action */}
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
          <Button
            label={selectedPrice ? `Continue at ${formatMoneyShort(selectedPrice)}` : 'Enter a price'}
            variant="primary"
            disabled={!selectedPrice}
            onPress={handleContinue}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },

  progressWrap: { paddingHorizontal: SIDE, paddingTop: 4, paddingBottom: 12, gap: 6 },
  progressTrack: { height: 4, borderRadius: 2, backgroundColor: COLORS.surfaceRaised, overflow: 'hidden' },
  progressFill: { height: 4, borderRadius: 2, backgroundColor: COLORS.brand },
  progressCaption: { ...TYPE.caption, ...TYPE.tabular, color: COLORS.textMuted },

  scrollContent: { paddingTop: 4, paddingBottom: 24 },

  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: SIDE,
    padding: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardName: { ...TYPE.headline, color: COLORS.text },
  cardMetaLine: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  cardMeta: { ...TYPE.footnote, color: COLORS.textMuted, flexShrink: 1 },

  priceBlock: { alignItems: 'center', paddingTop: 24, paddingBottom: 4, paddingHorizontal: SIDE },
  priceRow: { flexDirection: 'row', alignItems: 'center' },
  priceText: {
    fontSize: 48,
    lineHeight: 56,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: COLORS.text,
    ...TYPE.tabular,
  },
  priceInput: {
    minWidth: 60,
    height: 64,
    paddingVertical: 0,
    marginLeft: 2,
    includeFontPadding: false,
  },
  refRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  refPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  refLabel: { ...TYPE.footnote, color: COLORS.textMuted },
  refValue: { ...TYPE.footnote, ...TYPE.tabular, color: COLORS.text, fontWeight: '600' },
  profitPill: {
    marginTop: 12,
    borderRadius: RADIUS.full,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderWidth: 1,
  },
  profitPillGain: { backgroundColor: 'rgba(34,197,94,0.12)', borderColor: 'rgba(34,197,94,0.3)' },
  profitPillLoss: { backgroundColor: 'rgba(248,113,113,0.12)', borderColor: 'rgba(248,113,113,0.3)' },
  profitText: { ...TYPE.headline, ...TYPE.tabular },

  priceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, paddingHorizontal: SIDE },
  priceTile: {
    height: 56,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  priceTileSelected: { borderColor: COLORS.brand, backgroundColor: 'rgba(232,0,28,0.12)' },
  priceTileText: { ...TYPE.headline, ...TYPE.tabular, color: COLORS.textSecondary },
  priceTileTextSelected: { color: COLORS.text },
  priceTileGain: { ...TYPE.caption, ...TYPE.tabular, color: COLORS.success, marginTop: 1 },

  bottomBar: {
    paddingHorizontal: SIDE,
    paddingTop: 12,
    backgroundColor: COLORS.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
})
