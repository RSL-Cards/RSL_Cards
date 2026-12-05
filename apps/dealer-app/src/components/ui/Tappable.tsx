import React, { useRef } from "react";
import { Animated, GestureResponderEvent, Pressable, PressableProps, StyleProp, ViewStyle } from "react-native";
import { HIT_SLOP, MOTION } from "../../constants/theme";
import { haptics, HapticKind } from "../../lib/haptics";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface TappableProps extends Omit<PressableProps, "style"> {
  style?: StyleProp<ViewStyle>;
  /** How far the element shrinks while pressed. 0.97 for cards and rows, 0.94 for small buttons. */
  pressScale?: number;
  /** Haptic fired on press. Defaults to "tap"; use "press" for primary actions, "none" to skip. */
  haptic?: HapticKind;
  children?: React.ReactNode;
}

/**
 * The app's standard touchable: a quick scale-and-dim on press (layout never
 * moves), a haptic, a 44pt-friendly hit area and button semantics. Use it
 * instead of TouchableOpacity for anything a dealer taps. Layout styles
 * (flex, width, margins) work exactly as on a View.
 */
export function Tappable({
  style,
  pressScale = 0.97,
  haptic = "tap",
  onPress,
  onPressIn,
  onPressOut,
  disabled,
  hitSlop = HIT_SLOP,
  accessibilityRole = "button",
  children,
  ...rest
}: TappableProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  const animate = (to: number, op: number, duration: number) =>
    Animated.parallel([
      Animated.timing(scale, { toValue: to, duration, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: op, duration, useNativeDriver: true }),
    ]).start();

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ disabled: !!disabled, ...(rest.accessibilityState || {}) }}
      onPressIn={(e: GestureResponderEvent) => {
        animate(pressScale, 0.85, MOTION.fast);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        animate(1, 1, MOTION.base);
        onPressOut?.(e);
      }}
      onPress={(e: GestureResponderEvent) => {
        if (haptic !== "none") haptics[haptic]();
        onPress?.(e);
      }}
      style={[style, { transform: [{ scale }], opacity: disabled ? 0.45 : opacity }]}
    >
      {children}
    </AnimatedPressable>
  );
}
