import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Ellipse, Path } from "react-native-svg";

import { COLORS, ICON_SIZE, MOTION, RADIUS, TYPE } from "../../constants/theme";
import { Tappable } from "../ui/Tappable";
import { useReducedMotion } from "../../lib/useReducedMotion";

export type IconName = keyof typeof Ionicons.glyphMap;

/** Ionicons has no hockey glyph: a stick and puck drawn in the same outline style. */
export function HockeyIcon({ size = 24, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M16.5 2.5 9 16.2c-.5.9-1.4 1.5-2.5 1.5H3.2"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Ellipse cx={17.2} cy={18.6} rx={3.4} ry={1.6} stroke={color} strokeWidth={2} />
    </Svg>
  );
}

/** A spring from 0 to 1 that follows `on`, for check marks popping in. */
function useSelectSpring(on: boolean) {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) {
      v.setValue(on ? 1 : 0);
      return;
    }
    Animated.spring(v, { toValue: on ? 1 : 0, ...MOTION.spring, useNativeDriver: true }).start();
  }, [on, reduced]);
  return v;
}

/** Round check that pops in when selected and leaves an empty ring when not. */
function CheckMark({ selected }: { selected: boolean }) {
  const pop = useSelectSpring(selected);
  return (
    <View style={styles.checkRing}>
      <Animated.View
        style={[
          styles.checkFill,
          { opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] },
        ]}
      >
        <Ionicons name="checkmark" size={14} color={COLORS.white} />
      </Animated.View>
    </View>
  );
}

/** Two-column tile for picking what a dealer sells. */
export function SelectTile({
  label,
  hint,
  icon,
  renderIcon,
  selected,
  onPress,
  width,
}: {
  label: string;
  hint?: string;
  icon?: IconName;
  renderIcon?: (color: string) => React.ReactNode;
  selected: boolean;
  onPress: () => void;
  width: number;
}) {
  const iconColor = selected ? COLORS.primaryText : COLORS.textSecondary;
  return (
    <Tappable
      onPress={onPress}
      pressScale={0.95}
      style={[styles.tile, { width }, selected && styles.tileSelected]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={hint ? `${label}, ${hint}` : label}
    >
      <View style={styles.tileTop}>
        <View style={[styles.iconWell, selected && styles.iconWellSelected]}>
          {renderIcon ? renderIcon(iconColor) : <Ionicons name={icon!} size={ICON_SIZE.lg} color={iconColor} />}
        </View>
        <CheckMark selected={selected} />
      </View>
      <View>
        <Text style={[styles.tileLabel, selected && styles.tileLabelSelected]} numberOfLines={1}>
          {label}
        </Text>
        {hint ? (
          <Text style={styles.tileHint} numberOfLines={1}>
            {hint}
          </Text>
        ) : null}
      </View>
    </Tappable>
  );
}

/** Full-width row with a short description, for sales channels. */
export function SelectRow({
  label,
  description,
  icon,
  selected,
  onPress,
  first,
  last,
}: {
  label: string;
  description: string;
  icon: IconName;
  selected: boolean;
  onPress: () => void;
  first?: boolean;
  last?: boolean;
}) {
  return (
    <Tappable
      onPress={onPress}
      pressScale={0.98}
      style={[
        styles.row,
        first && styles.rowFirst,
        last && styles.rowLast,
        !last && styles.rowDivider,
        selected && styles.rowSelected,
      ]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${label}, ${description}`}
    >
      <View style={[styles.rowIcon, selected && styles.iconWellSelected]}>
        <Ionicons name={icon} size={ICON_SIZE.md} color={selected ? COLORS.primaryText : COLORS.textSecondary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.rowDescription} numberOfLines={1}>
          {description}
        </Text>
      </View>
      <CheckMark selected={selected} />
    </Tappable>
  );
}

const styles = StyleSheet.create({
  tile: {
    height: 112,
    padding: 14,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: "space-between",
  },
  tileSelected: {
    backgroundColor: "rgba(37,99,235,0.14)",
    borderColor: COLORS.primary,
  },
  tileTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  iconWell: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWellSelected: {
    backgroundColor: "rgba(37,99,235,0.22)",
  },
  tileLabel: {
    ...TYPE.headline,
    color: COLORS.textSecondary,
  },
  tileLabelSelected: {
    color: COLORS.text,
  },
  tileHint: {
    ...TYPE.caption,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  checkRing: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkFill: {
    position: "absolute",
    top: -1.5,
    left: -1.5,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 68,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: COLORS.surface,
  },
  rowFirst: {
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
  },
  rowLast: {
    borderBottomLeftRadius: RADIUS.lg,
    borderBottomRightRadius: RADIUS.lg,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  rowSelected: {
    backgroundColor: "rgba(37,99,235,0.12)",
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: {
    ...TYPE.headline,
    color: COLORS.text,
  },
  rowDescription: {
    ...TYPE.footnote,
    color: COLORS.textMuted,
    marginTop: 1,
  },
});
