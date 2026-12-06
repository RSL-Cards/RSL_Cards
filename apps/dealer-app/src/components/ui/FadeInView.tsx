import React, { useEffect, useRef } from "react";
import { Animated, StyleProp, ViewStyle } from "react-native";
import { MOTION } from "../../constants/theme";
import { useReducedMotion } from "../../lib/useReducedMotion";

interface FadeInViewProps {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Position in a list; items enter one after another (capped so long lists don't drag). */
  index?: number;
  /** Extra delay in ms before this element starts. */
  delay?: number;
  /** Distance in points the element rises while fading in. */
  offset?: number;
}

/**
 * Fades and lifts content into place when it first mounts. Wrap list rows with
 * `index` for a short stagger. With Reduce Motion on, content just appears.
 */
export function FadeInView({ children, style, index = 0, delay = 0, offset = 8 }: FadeInViewProps) {
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return;
    }
    Animated.timing(progress, {
      toValue: 1,
      duration: MOTION.base,
      delay: delay + Math.min(index, 8) * MOTION.stagger,
      useNativeDriver: true,
    }).start();
  }, [reduced]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [offset, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
