import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useState } from 'react'
import { View, Text, StyleSheet, FlatList } from 'react-native'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useDealTabStore } from '../../src/stores/dealTabStore'
import { ScreenHeader } from '../../src/components/ui/ScreenHeader'
import { Tappable } from '../../src/components/ui/Tappable'
import { FadeInView } from '../../src/components/ui/FadeInView'
import { Button } from '../../src/components/ui/Button'

import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../../src/constants/theme";

const STEP = 2
const TOTAL_STEPS = 4

type IconName = keyof typeof Ionicons.glyphMap

const CHANNELS: { key: string; icon: IconName; label: string; sub: string }[] = [
  { key: 'card_show', icon: 'people-outline', label: 'Card show', sub: 'In-person event' },
  { key: 'ebay', icon: 'cart-outline', label: 'eBay', sub: 'Online auction' },
  { key: 'myslabs', icon: 'cube-outline', label: 'MySlabs', sub: 'Slab marketplace' },
  { key: 'facebook', icon: 'logo-facebook', label: 'Facebook', sub: 'Groups or Marketplace' },
  { key: 'local_store', icon: 'storefront-outline', label: 'Local store', sub: 'Retail location' },
  { key: 'other', icon: 'ellipsis-horizontal-circle-outline', label: 'Other', sub: 'Private sale' },
]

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

export default function SellChannelScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const tabs = useDealTabStore((s) => s.tabs)
  const updateTab = useDealTabStore((s) => s.updateTab)
  const activeTab = tabs[tabs.length - 1]

  // Default selected channel if none provided yet
  const [selected, setSelected] = useState<string | null>(activeTab?.channel || null)

  const handleContinue = () => {
    if (activeTab?.id && selected) {
      updateTab(activeTab.id, { channel: selected })
    }
    router.push('/sell/price')
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Sell" subtitle="Channel" leading="back" />
      <StepProgress step={STEP} total={TOTAL_STEPS} />

      <View style={styles.content}>
        <Text style={styles.title} accessibilityRole="header">Where did you sell it?</Text>

        <FlatList
          data={CHANNELS}
          keyExtractor={(item) => item.key}
          contentContainerStyle={{ gap: 8, paddingBottom: 24 }}
          renderItem={({ item, index }) => {
            const isSelected = selected === item.key
            return (
              <FadeInView index={index}>
                <Tappable
                  style={[styles.channelRow, isSelected && styles.channelRowSelected]}
                  onPress={() => setSelected(item.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                  accessibilityLabel={`${item.label}, ${item.sub}`}
                >
                  <View style={styles.iconBox}>
                    <Ionicons
                      name={item.icon}
                      size={ICON_SIZE.md}
                      color={isSelected ? COLORS.text : COLORS.textSecondary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.channelLabel}>{item.label}</Text>
                    <Text style={styles.channelSub}>{item.sub}</Text>
                  </View>
                  <Ionicons
                    name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                    size={ICON_SIZE.lg}
                    color={isSelected ? COLORS.brand : COLORS.border}
                  />
                </Tappable>
              </FadeInView>
            )
          }}
        />
      </View>

      {/* Sticky action */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
        <Button label="Continue" variant="primary" disabled={!selected} onPress={handleContinue} />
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

  content: { flex: 1, paddingHorizontal: 20, paddingTop: 12 },
  title: { ...TYPE.title2, color: COLORS.text, marginBottom: 16 },
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  channelRowSelected: {
    borderColor: COLORS.brand,
    backgroundColor: 'rgba(232,0,28,0.12)',
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelLabel: { ...TYPE.headline, color: COLORS.text },
  channelSub: { ...TYPE.footnote, color: COLORS.textMuted, marginTop: 2 },
  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: COLORS.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
})
