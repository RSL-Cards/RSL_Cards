import React, { useEffect, useRef } from "react";
import { View, Image, Animated, Easing, Text, StyleSheet } from "react-native";

import { COLORS, RADIUS, TYPE } from "../constants/theme";
import { useReducedMotion } from "../lib/useReducedMotion";

interface RSLLoaderProps {
  size?: number;
  label?: string;
}

const TRACK_WIDTH = 120;
const BAR_WIDTH = 40;

/**
 * Branded loading state: the RSL logo breathing gently over a thin bar with a
 * short red segment sliding across. Calm and flat (no glow); with Reduce
 * Motion on, it holds still.
 */
export default function RSLLoader({ size = 80, label = "Loading" }: RSLLoaderProps) {
  const reduced = useReducedMotion();
  const pulse = useRef(new Animated.Value(1)).current;
  const slide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduced) {
      pulse.setValue(1);
      slide.setValue(0.5);
      return;
    }

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.03, duration: 1100, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.98, duration: 1100, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    const slideLoop = Animated.loop(
      Animated.timing(slide, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.cubic), useNativeDriver: true })
    );

    pulseLoop.start();
    slideLoop.start();
    return () => {
      pulseLoop.stop();
      slideLoop.stop();
    };
  }, [reduced, pulse, slide]);

  const translateX = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [-BAR_WIDTH, TRACK_WIDTH],
  });

  // rsl-logo.jpeg is a 975x263 lockup (icon + wordmark).
  const logoHeight = Math.round(size * 0.65);
  const logoWidth = Math.round(logoHeight * (975 / 263));

  return (
    <View
      style={styles.container}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
    >
      <Animated.View style={[styles.logoWrapper, { transform: [{ scale: pulse }] }]}>
        <Image
          source={require("../../assets/rsl-logo.jpeg")}
          style={{ width: logoWidth, height: logoHeight }}
          resizeMode="contain"
        />
      </Animated.View>

      <View style={styles.track}>
        <Animated.View style={[styles.bar, { transform: [{ translateX }] }]} />
      </View>

      {!!label && <Text style={styles.statusText}>{label}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 24,
  },
  logoWrapper: {
    marginBottom: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  track: {
    width: TRACK_WIDTH,
    height: 3,
    backgroundColor: COLORS.surfaceRaised,
    borderRadius: RADIUS.full,
    overflow: "hidden",
  },
  bar: {
    width: BAR_WIDTH,
    height: 3,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.brand,
  },
  statusText: {
    ...TYPE.caption,
    color: COLORS.textMuted,
    marginTop: 12,
  },
});
