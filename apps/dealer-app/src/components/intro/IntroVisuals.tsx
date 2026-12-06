import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS, TYPE } from "../../constants/theme";
import { DemoSlab } from "./DemoSlab";

/**
 * The three illustrations on the first-run intro. Each is a small, faithful
 * piece of the real app (a sale receipt, a show summary, an eBay listing)
 * placed over an original example card. All numbers are sample data.
 */

interface VisualProps {
  width: number;
  height: number;
}

function ExampleTag() {
  return (
    <View style={styles.exampleTag}>
      <Text style={styles.exampleText}>Example</Text>
    </View>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: "success" | "muted" }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text
        style={[
          styles.rowValue,
          tone === "success" && { color: COLORS.success, fontWeight: "700" },
          tone === "muted" && { color: COLORS.textSecondary },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

/** Slide 1: a card on the table and the sale it just became. */
export function SaleVisual({ width, height }: VisualProps) {
  const slabW = Math.min(width * 0.52, height * 0.5);
  return (
    <View style={[styles.stage, { width, height }]}>
      <ExampleTag />
      <DemoSlab
        width={slabW}
        player="Marcus Hale"
        team="Harbor City"
        number="23"
        setLine="2019 · Rookie"
        grade="10"
        sport="basketball"
        colors={["#7A0010", "#E8001C"]}
        style={{ position: "absolute", left: width * 0.08, top: height * 0.04, transform: [{ rotate: "-7deg" }] }}
      />
      <View style={[styles.panel, { width: Math.max(width * 0.6, 244), right: width * 0.04, bottom: height * 0.06 }]}>
        <View style={styles.panelHeader}>
          <View style={styles.checkDot}>
            <Ionicons name="checkmark" size={14} color={COLORS.white} />
          </View>
          <Text style={styles.panelTitle} numberOfLines={1}>
            Sale logged
          </Text>
          <Text style={styles.panelTime}>2:41 PM</Text>
        </View>
        <Row label="Sold" value="$420.00" />
        <Row label="Your cost" value="$285.00" tone="muted" />
        <View style={styles.divider} />
        <Row label="Profit" value="+$135.00" tone="success" />
        <View style={styles.chips}>
          {["Cash", "Venmo", "Zelle"].map((m) => (
            <View key={m} style={[styles.chip, m === "Venmo" && styles.chipOn]}>
              <Text style={[styles.chipText, m === "Venmo" && styles.chipTextOn]}>{m}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const BARS = [0.35, 0.55, 0.4, 0.8, 0.62, 1, 0.72, 0.5];

/** Slide 2: today's numbers at the show, at a glance. */
export function ProfitVisual({ width, height }: VisualProps) {
  const slabW = Math.min(width * 0.44, height * 0.44);
  const chartH = 64;
  return (
    <View style={[styles.stage, { width, height }]}>
      <ExampleTag />
      <DemoSlab
        width={slabW}
        player="Leo Navarro"
        team="Bay Port"
        number="7"
        setLine="2021 · Auto"
        grade="9"
        sport="baseball"
        colors={["#0E2A5C", "#2563EB"]}
        style={{ position: "absolute", left: width * 0.06, top: height * 0.03, transform: [{ rotate: "-6deg" }] }}
      />
      <View style={[styles.panel, { width: Math.max(width * 0.66, 250), right: width * 0.02, bottom: height * 0.05 }]}>
        <Text style={styles.overline}>Spring Card Show · Today</Text>
        <Text style={styles.bigNumber}>+$1,240</Text>
        <Text style={styles.subtle}>profit so far</Text>
        <View style={[styles.chart, { height: chartH }]}>
          {BARS.map((b, i) => (
            <View
              key={i}
              style={[
                styles.bar,
                { height: `${b * 100}%` },
                i === 5 && { backgroundColor: COLORS.success },
              ]}
            />
          ))}
        </View>
        <View style={styles.statRow}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>18</Text>
            <Text style={styles.statLabel}>Deals</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>12</Text>
            <Text style={styles.statLabel}>Sold</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>6</Text>
            <Text style={styles.statLabel}>Bought</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

/** Slide 3: inventory card turned into a priced eBay listing. */
export function ListingVisual({ width, height }: VisualProps) {
  const slabW = Math.min(width * 0.46, height * 0.46);
  return (
    <View style={[styles.stage, { width, height }]}>
      <ExampleTag />
      <DemoSlab
        width={slabW}
        player="Darius King"
        team="Northfield"
        number="12"
        setLine="2020 · Rookie"
        grade="9.5"
        sport="football"
        colors={["#06402B", "#16A34A"]}
        style={{ position: "absolute", left: width * 0.1, top: height * 0.03, transform: [{ rotate: "-5deg" }] }}
      />
      <View style={[styles.panel, { width: Math.max(width * 0.64, 250), right: width * 0.04, bottom: height * 0.06 }]}>
        <View style={styles.panelHeader}>
          <Ionicons name="pricetag" size={15} color={COLORS.primaryText} />
          <Text style={styles.panelTitle} numberOfLines={1}>
            Ready to list
          </Text>
        </View>
        <Text style={styles.listingTitle} numberOfLines={2}>
          2020 Darius King Rookie #12 Graded 9.5
        </Text>
        <Text style={styles.price}>$249.99</Text>
        <View style={styles.comps}>
          <Ionicons name="stats-chart" size={12} color={COLORS.textSecondary} />
          <Text style={styles.compsText} numberOfLines={1}>
            Sold comps $230–$265
          </Text>
        </View>
        <View style={styles.listedBtn}>
          <Text style={styles.listedText}>List on eBay</Text>
          <Ionicons name="arrow-forward" size={16} color={COLORS.white} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    position: "relative",
  },
  exampleTag: {
    position: "absolute",
    top: 0,
    right: 0,
    zIndex: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  exampleText: {
    ...TYPE.caption,
    color: COLORS.textSecondary,
  },
  panel: {
    position: "absolute",
    zIndex: 2,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 14,
  },
  panelHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  checkDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.success,
    alignItems: "center",
    justifyContent: "center",
  },
  panelTitle: {
    ...TYPE.headline,
    color: COLORS.text,
    flex: 1,
  },
  panelTime: {
    ...TYPE.caption,
    color: COLORS.textMuted,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 3,
  },
  rowLabel: {
    ...TYPE.subhead,
    color: COLORS.textSecondary,
  },
  rowValue: {
    ...TYPE.subhead,
    ...TYPE.tabular,
    color: COLORS.text,
    fontWeight: "600",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.border,
    marginVertical: 6,
  },
  chips: {
    flexDirection: "row",
    gap: 6,
    marginTop: 10,
  },
  chip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipOn: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    ...TYPE.caption,
    color: COLORS.textSecondary,
  },
  chipTextOn: {
    color: COLORS.white,
  },
  overline: {
    ...TYPE.overline,
    color: COLORS.textMuted,
  },
  bigNumber: {
    ...TYPE.display,
    ...TYPE.tabular,
    color: COLORS.success,
    marginTop: 2,
  },
  subtle: {
    ...TYPE.footnote,
    color: COLORS.textSecondary,
  },
  chart: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    marginTop: 12,
  },
  bar: {
    flex: 1,
    borderRadius: 4,
    backgroundColor: COLORS.surfaceRaised,
  },
  statRow: {
    flexDirection: "row",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  stat: {
    flex: 1,
  },
  statValue: {
    ...TYPE.title3,
    ...TYPE.tabular,
    color: COLORS.text,
  },
  statLabel: {
    ...TYPE.caption,
    color: COLORS.textMuted,
  },
  listingTitle: {
    ...TYPE.subhead,
    color: COLORS.text,
  },
  price: {
    ...TYPE.title2,
    ...TYPE.tabular,
    color: COLORS.text,
    marginTop: 6,
  },
  comps: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 4,
  },
  compsText: {
    ...TYPE.caption,
    color: COLORS.textSecondary,
    flexShrink: 1,
  },
  listedBtn: {
    marginTop: 12,
    height: 34,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  listedText: {
    ...TYPE.subhead,
    color: COLORS.white,
    fontWeight: "600",
  },
});
