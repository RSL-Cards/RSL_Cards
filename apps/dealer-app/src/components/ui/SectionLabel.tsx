import React from "react";
import { StyleProp, StyleSheet, Text, TextStyle, View } from "react-native";
import { COLORS, TYPE } from "../../constants/theme";

interface SectionLabelProps {
  children: string;
  /** Optional small action on the right, e.g. "See all". */
  action?: React.ReactNode;
  style?: StyleProp<TextStyle>;
}

/** The small uppercase label above a group of rows or cards. */
export function SectionLabel({ children, action, style }: SectionLabelProps) {
  return (
    <View style={styles.row}>
      <Text style={[styles.text, style]} accessibilityRole="header">
        {children}
      </Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 24,
    marginBottom: 8,
  },
  text: { ...TYPE.overline, color: COLORS.textMuted },
});
