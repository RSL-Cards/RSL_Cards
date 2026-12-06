import { View, Text, StyleSheet } from "react-native";
import { ToastConfig } from "react-native-toast-message";
import { Ionicons } from "@expo/vector-icons";

import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../constants/theme";

type Kind = "success" | "error" | "info";

const KIND: Record<Kind, { icon: keyof typeof Ionicons.glyphMap; color: string }> = {
  success: { icon: "checkmark-circle", color: COLORS.success },
  error: { icon: "alert-circle", color: COLORS.dangerText },
  info: { icon: "information-circle", color: COLORS.primaryText },
};

/** One toast look for every type: surface card, border, a type icon, title and optional detail. */
function ToastCard({ kind, text1, text2 }: { kind: Kind; text1?: string; text2?: string }) {
  const { icon, color } = KIND[kind];
  return (
    <View
      style={styles.container}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Ionicons name={icon} size={ICON_SIZE.lg} color={color} style={styles.icon} />
      <View style={styles.textWrap}>
        {text1 ? <Text style={styles.title}>{text1}</Text> : null}
        {text2 ? <Text style={styles.subtitle}>{text2}</Text> : null}
      </View>
    </View>
  );
}

export const toastConfig: ToastConfig = {
  success: ({ text1, text2 }) => <ToastCard kind="success" text1={text1} text2={text2} />,
  error: ({ text1, text2 }) => <ToastCard kind="error" text1={text1} text2={text2} />,
  info: ({ text1, text2 }) => <ToastCard kind="info" text1={text1} text2={text2} />,
};

const styles = StyleSheet.create({
  container: {
    width: "90%",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 12,
    paddingHorizontal: 14,
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  icon: {
    marginRight: 12,
  },
  textWrap: {
    flex: 1,
    justifyContent: "center",
    minHeight: 24,
  },
  title: {
    ...TYPE.subhead,
    fontWeight: "600",
    color: COLORS.text,
  },
  subtitle: {
    ...TYPE.footnote,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
});
