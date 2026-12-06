import React from "react";
import { StyleSheet, Text, View, ViewStyle, StyleProp } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, LinearGradient as SvgGradient, Polygon, Stop } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";

export type DemoSport = "basketball" | "baseball" | "football";

export interface DemoSlabProps {
  /** Overall slab width in points; height follows the real slab proportion. */
  width: number;
  player: string;
  team: string;
  number: string;
  /** Short label line, e.g. "2019 · Rookie". No real set names. */
  setLine: string;
  grade: string;
  sport: DemoSport;
  /** Two colors for the card face, dark to light. */
  colors: [string, string];
  style?: StyleProp<ViewStyle>;
}

const SPORT_ICON: Record<DemoSport, keyof typeof Ionicons.glyphMap> = {
  basketball: "basketball",
  baseball: "baseball",
  football: "american-football",
};

/**
 * An original, illustrated graded card for the intro slides. Drawn entirely in
 * code: no real card photos, set names, grader or league marks. Player names
 * passed in should be fictional.
 */
export function DemoSlab({ width, player, team, number, setLine, grade, sport, colors, style }: DemoSlabProps) {
  const pad = Math.round(width * 0.055);
  const cardW = width - pad * 2;
  const cardH = Math.round(cardW * 1.4);
  const labelH = Math.round(width * 0.25);
  const s = width / 200; // type scale relative to a 200pt slab

  return (
    <View
      style={[styles.slab, { width, padding: pad, borderRadius: 14 * s, gap: pad * 0.8 }, style]}
      accessible
      accessibilityLabel={`Example graded card: ${player}, grade ${grade}`}
    >
      {/* Grade label */}
      <View style={[styles.label, { height: labelH, borderRadius: 6 * s, paddingHorizontal: 9 * s }]}>
        <View style={[styles.labelAccent, { width: 4 * s, borderTopLeftRadius: 6 * s, borderBottomLeftRadius: 6 * s }]} />
        <View style={{ flex: 1, paddingLeft: 4 * s }}>
          <Text style={[styles.labelSmall, { fontSize: 7.5 * s }]} numberOfLines={1}>
            {setLine.toUpperCase()}
          </Text>
          <Text style={[styles.labelName, { fontSize: 11 * s }]} numberOfLines={1}>
            {player}
          </Text>
          <Text style={[styles.labelSmall, { fontSize: 7 * s }]} numberOfLines={1}>
            #{number} · SAMPLE
          </Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={[styles.grade, { fontSize: 24 * s, lineHeight: 26 * s }]}>{grade}</Text>
          <Text style={[styles.labelSmall, { fontSize: 7 * s }]}>GEM MT</Text>
        </View>
      </View>

      {/* Card face */}
      <View style={[styles.card, { height: cardH, borderRadius: 7 * s, borderWidth: 3 * s }]}>
        <LinearGradient colors={colors} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />

        {/* Refractor-style light streaks */}
        <Svg width={cardW} height={cardH} style={StyleSheet.absoluteFill}>
          <Defs>
            <SvgGradient id="streak" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
              <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.28" />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </SvgGradient>
          </Defs>
          <Polygon points={`${cardW * 0.1},0 ${cardW * 0.32},0 ${cardW * 0.02},${cardH} ${-cardW * 0.2},${cardH}`} fill="url(#streak)" />
          <Polygon points={`${cardW * 0.62},0 ${cardW * 0.72},0 ${cardW * 0.42},${cardH} ${cardW * 0.32},${cardH}`} fill="url(#streak)" />
          <Polygon points={`${cardW * 0.98},0 ${cardW * 1.2},0 ${cardW * 0.9},${cardH} ${cardW * 0.68},${cardH}`} fill="url(#streak)" />
        </Svg>

        {/* Big jersey number behind the ball */}
        <Text style={[styles.jersey, { fontSize: 120 * s, lineHeight: 130 * s, top: cardH * 0.08 }]} numberOfLines={1}>
          {number}
        </Text>

        <View style={[styles.ballWrap, { width: 66 * s, height: 66 * s, borderRadius: 33 * s, top: cardH * 0.3 }]}>
          <Ionicons name={SPORT_ICON[sport]} size={40 * s} color="#FFFFFF" />
        </View>

        {/* Name plate */}
        <View style={[styles.plate, { paddingVertical: 6 * s, paddingHorizontal: 8 * s }]}>
          <Text style={[styles.plateName, { fontSize: 11.5 * s }]} numberOfLines={1}>
            {player.toUpperCase()}
          </Text>
          <Text style={[styles.plateTeam, { fontSize: 8 * s }]} numberOfLines={1}>
            {team.toUpperCase()}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  slab: {
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.24)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.45,
    shadowRadius: 22,
    elevation: 12,
  },
  label: {
    backgroundColor: "#F4F6FA",
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
  },
  labelAccent: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: "#E8001C",
  },
  labelSmall: {
    color: "#4A5466",
    fontWeight: "600",
    letterSpacing: 0.4,
  },
  labelName: {
    color: "#0B0E13",
    fontWeight: "700",
    marginVertical: 1,
  },
  grade: {
    color: "#0B0E13",
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  card: {
    overflow: "hidden",
    borderColor: "rgba(255,255,255,0.85)",
    alignItems: "center",
  },
  jersey: {
    position: "absolute",
    color: "rgba(255,255,255,0.16)",
    fontWeight: "700",
    letterSpacing: -4,
  },
  ballWrap: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.22)",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.35)",
  },
  plate: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(11,14,19,0.78)",
    alignItems: "center",
  },
  plateName: {
    color: "#FFFFFF",
    fontWeight: "700",
    letterSpacing: 1.2,
  },
  plateTeam: {
    color: "rgba(255,255,255,0.7)",
    fontWeight: "600",
    letterSpacing: 1,
    marginTop: 1,
  },
});
