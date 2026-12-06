import { SafeAreaView } from 'react-native-safe-area-context';
import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, View, Text, ScrollView, Dimensions, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'

import { COLORS, MOTION, RADIUS, TYPE } from "../../../src/constants/theme";
import { Button } from "../../../src/components/ui/Button";
import { FadeInView } from "../../../src/components/ui/FadeInView";
import { useReducedMotion } from "../../../src/lib/useReducedMotion";
import { notificationService } from "../../../src/services/notificationService";
const { width: SCREEN_WIDTH } = Dimensions.get('window')

const SLIDES: {
  color: string
  tint: string
  iconName: keyof typeof Ionicons.glyphMap
  title: string
  subtitle: string
}[] = [
  {
    color: COLORS.primaryText,
    tint: 'rgba(37,99,235,0.16)',
    iconName: 'bag-add-outline',
    title: 'Tap Buy when you purchase a card',
    subtitle: 'At a show, scan or search, enter the price, and you are done in about 10 seconds.',
  },
  {
    color: COLORS.dangerText,
    tint: 'rgba(232,0,28,0.14)',
    iconName: 'cash-outline',
    title: 'Tap Sell when you make a sale',
    subtitle: 'Profit is calculated instantly, with a QR code for digital payment.',
  },
  {
    color: COLORS.success,
    tint: 'rgba(34,197,94,0.14)',
    iconName: 'bar-chart-outline',
    title: 'Track everything in Reports',
    subtitle: 'Daily, weekly and monthly profit, so you always know your numbers.',
  },
]

const TOTAL_STEPS = 4;

/** Thin brand-red progress bar that grows from the previous step to this one. */
function StepProgress({ step }: { step: number }) {
  const reduced = useReducedMotion();
  const from = (step - 1) / TOTAL_STEPS;
  const to = step / TOTAL_STEPS;
  const progress = useRef(new Animated.Value(from)).current;

  useEffect(() => {
    if (reduced) {
      progress.setValue(to);
      return;
    }
    Animated.timing(progress, {
      toValue: to,
      duration: MOTION.slow,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [reduced]);

  return (
    <View style={progressStyles.wrap}>
      <View
        style={progressStyles.track}
        accessibilityRole="progressbar"
        accessibilityLabel={`Step ${step} of ${TOTAL_STEPS}`}
        accessibilityValue={{ min: 0, max: TOTAL_STEPS, now: step }}
      >
        <Animated.View
          style={[
            progressStyles.fill,
            { width: progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) },
          ]}
        />
      </View>
      <Text style={progressStyles.stepText}>
        Step {step} of {TOTAL_STEPS}
      </Text>
    </View>
  );
}

const progressStyles = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingTop: 12 },
  track: { height: 4, borderRadius: RADIUS.full, backgroundColor: COLORS.surfaceRaised, overflow: "hidden" },
  fill: { height: 4, borderRadius: RADIUS.full, backgroundColor: COLORS.brand },
  stepText: { ...TYPE.caption, color: COLORS.textMuted, marginTop: 12 },
});

export default function TutorialScreen() {
  const router = useRouter()
  const scrollRef = useRef<ScrollView>(null)
  const [currentSlide, setCurrentSlide] = useState(0)

  const handleScroll = (e: any) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH)
    setCurrentSlide(idx)
  }

  return (
    <SafeAreaView style={styles.container}>
      <StepProgress step={4} />

      <FadeInView style={{ alignItems: 'center', marginTop: 32, paddingHorizontal: 20 }}>
        <Text style={styles.title} accessibilityRole="header">You're all set</Text>
        <Text style={styles.subtitle}>Here's how RSL Cards works</Text>
      </FadeInView>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScroll}
        style={{ marginTop: 24 }}
      >
        {SLIDES.map((slide, i) => (
          <View key={i} style={[styles.slide, { width: SCREEN_WIDTH }]}>
            <View style={[styles.heroCircle, { backgroundColor: slide.tint }]}>
              <Ionicons name={slide.iconName} size={44} color={slide.color} />
            </View>
            <Text style={styles.slideTitle}>{slide.title}</Text>
            <Text style={styles.slideSubtitle}>{slide.subtitle}</Text>
          </View>
        ))}
      </ScrollView>

      <View
        style={styles.dotsRow}
        accessibilityLabel={`Slide ${currentSlide + 1} of ${SLIDES.length}`}
      >
        {SLIDES.map((_, i) => (
          <View key={i} style={[styles.dot, i === currentSlide && styles.dotActive]} />
        ))}
      </View>

      <View style={styles.bottomSection}>
        {currentSlide === SLIDES.length - 1 ? (
          <Button
            label="Get Started"
            variant="primary"
            icon="arrow-forward"
            iconPosition="right"
            onPress={() => {
              // End of onboarding: a natural moment to ask for notifications
              // (sales, price jumps, show reminders). Doesn't block navigation.
              notificationService.registerForPushNotificationsAsync({ prompt: true }).catch(() => {});
              router.replace('/(tabs)');
            }}
          />
        ) : (
          <Button
            label="Next"
            variant="secondary"
            icon="arrow-forward"
            iconPosition="right"
            onPress={() => {
              const next = currentSlide + 1
              scrollRef.current?.scrollTo({ x: next * SCREEN_WIDTH, animated: true })
              setCurrentSlide(next)
            }}
          />
        )}
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  title: { ...TYPE.title2, color: COLORS.text, textAlign: 'center' },
  subtitle: { ...TYPE.subhead, color: COLORS.textSecondary, textAlign: 'center', marginTop: 6 },
  slide: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  heroCircle: { width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center', marginBottom: 28 },
  slideTitle: { ...TYPE.title3, fontSize: 20, lineHeight: 26, color: COLORS.text, textAlign: 'center', marginBottom: 8 },
  slideSubtitle: { ...TYPE.callout, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 21 },
  dotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 24 },
  dot: { width: 8, height: 8, borderRadius: RADIUS.full, backgroundColor: COLORS.surfaceRaised },
  dotActive: { backgroundColor: COLORS.text, width: 24 },
  bottomSection: { paddingHorizontal: 20, paddingBottom: 16, marginTop: 24 },
})
