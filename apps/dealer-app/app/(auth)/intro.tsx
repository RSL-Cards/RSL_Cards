import { useRef, useState } from "react";
import {
  Animated,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import { COLORS, HIT_SLOP, RADIUS, TYPE } from "../../src/constants/theme";
import { Button } from "../../src/components/ui/Button";
import { Tappable } from "../../src/components/ui/Tappable";
import { FadeInView } from "../../src/components/ui/FadeInView";
import { ListingVisual, ProfitVisual, SaleVisual } from "../../src/components/intro/IntroVisuals";
import { haptics } from "../../src/lib/haptics";
import { markIntroSeen } from "../../src/lib/introSeen";
import { useReducedMotion } from "../../src/lib/useReducedMotion";

/**
 * First-run intro, shown once to signed-out users before the welcome screen.
 * Three swipeable slides show what the app does for a dealer; one button moves
 * forward, "Sign in" skips straight to login. See DESIGN.md, "First-run intro".
 */
const SLIDES = [
  {
    key: "log",
    title: "Log every deal\nin seconds",
    body: "Built for the table at a card show. Price it, tap Sell, and the profit is done.",
    Visual: SaleVisual,
  },
  {
    key: "profit",
    title: "Know your profit\nat every show",
    body: "Deals, cash and profit for today, this show, or the whole year.",
    Visual: ProfitVisual,
  },
  {
    key: "ebay",
    title: "List to eBay\nin one tap",
    body: "Turn inventory into a priced listing, with recent sold comps to back it up.",
    Visual: ListingVisual,
  },
] as const;

export default function IntroScreen() {
  const router = useRouter();
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  const scrollX = useRef(new Animated.Value(0)).current;
  const listRef = useRef<Animated.FlatList<(typeof SLIDES)[number]> | null>(null);
  const [index, setIndex] = useState(0);
  const [visualH, setVisualH] = useState(0);

  const isLast = index === SLIDES.length - 1;

  const finish = async (to: "welcome" | "login") => {
    await markIntroSeen();
    router.replace("/(auth)/welcome");
    if (to === "login") router.push("/(auth)/login");
  };

  const goNext = () => {
    if (isLast) {
      haptics.press();
      finish("welcome");
      return;
    }
    haptics.tap();
    listRef.current?.scrollToOffset({ offset: (index + 1) * width, animated: !reduced });
  };

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    if (next !== index) {
      setIndex(next);
      haptics.tap();
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <View style={styles.brand}>
          <Image source={require("../../assets/rslicon.jpeg")} style={styles.brandIcon} accessibilityIgnoresInvertColors />
          <Text style={styles.brandText}>RSL Cards</Text>
        </View>
        <Tappable onPress={() => finish("login")} hitSlop={HIT_SLOP} accessibilityRole="button" accessibilityLabel="Sign in">
          <Text style={styles.signIn}>Sign in</Text>
        </Tappable>
      </View>

      {/* Slides */}
      <Animated.FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(s) => s.key}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumEnd}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true })}
        scrollEventThrottle={16}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        style={styles.list}
        renderItem={({ item, index: i }) => {
          const range = [(i - 1) * width, i * width, (i + 1) * width];
          const visualStyle = reduced
            ? undefined
            : {
                opacity: scrollX.interpolate({ inputRange: range, outputRange: [0, 1, 0], extrapolate: "clamp" }),
                transform: [
                  { translateX: scrollX.interpolate({ inputRange: range, outputRange: [width * 0.25, 0, -width * 0.25], extrapolate: "clamp" }) },
                  { scale: scrollX.interpolate({ inputRange: range, outputRange: [0.92, 1, 0.92], extrapolate: "clamp" }) },
                ],
              };
          const { Visual } = item;
          return (
            <View style={[styles.slide, { width }]}>
              <View style={styles.visualArea} onLayout={i === 0 ? (e) => setVisualH(e.nativeEvent.layout.height) : undefined}>
                {visualH > 0 && (
                  <FadeInView offset={16} style={{ flex: 1 }}>
                    <Animated.View style={[{ flex: 1 }, visualStyle]}>
                      <Visual width={width - 40} height={visualH} />
                    </Animated.View>
                  </FadeInView>
                )}
              </View>
              <View style={styles.copy}>
                <Text style={styles.title} accessibilityRole="header">
                  {item.title}
                </Text>
                <Text style={styles.body}>{item.body}</Text>
              </View>
            </View>
          );
        }}
      />

      {/* Footer: dots + one action */}
      <View style={styles.footer}>
        <View style={styles.dots} accessibilityLabel={`Slide ${index + 1} of ${SLIDES.length}`}>
          {SLIDES.map((s, i) => {
            const range = [(i - 1) * width, i * width, (i + 1) * width];
            const active = scrollX.interpolate({ inputRange: range, outputRange: [0, 1, 0], extrapolate: "clamp" });
            const idle = scrollX.interpolate({ inputRange: range, outputRange: [1, 0, 1], extrapolate: "clamp" });
            return (
              <View key={s.key} style={styles.dotSlot}>
                <Animated.View style={[styles.dot, { opacity: idle }]} />
                <Animated.View style={[styles.dotActive, { opacity: active }]} />
              </View>
            );
          })}
        </View>
        <Button label={isLast ? "Get started" : "Continue"} variant="primary" size="lg" onPress={goNext} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  brandIcon: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.sm,
  },
  brandText: {
    ...TYPE.headline,
    color: COLORS.text,
  },
  signIn: {
    ...TYPE.headline,
    color: COLORS.primaryText,
  },
  list: {
    flex: 1,
  },
  slide: {
    flex: 1,
    paddingHorizontal: 20,
  },
  visualArea: {
    flex: 1,
    marginTop: 16,
    marginBottom: 8,
  },
  copy: {
    paddingTop: 8,
    minHeight: 124,
  },
  title: {
    ...TYPE.title1,
    color: COLORS.text,
  },
  body: {
    ...TYPE.body,
    color: COLORS.textSecondary,
    marginTop: 8,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    gap: 18,
  },
  dots: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: -4,
  },
  dotSlot: {
    width: 30,
    height: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.border,
  },
  dotActive: {
    position: "absolute",
    width: 22,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.brand,
  },
});
