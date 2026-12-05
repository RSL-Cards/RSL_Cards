import React from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  ScrollView,
  Linking,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { acceptAiConsent } from "../lib/aiConsent";

import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../constants/theme";
import { Button } from "./ui/Button";
import { Tappable } from "./ui/Tappable";
type Props = {
  visible: boolean;
  onAccepted: () => void;
  onDeclined: () => void;
  title?: string;
};

/**
 * First-run consent before sending card photos / prompts to Google Gemini.
 */
export function AiConsentModal({
  visible,
  onAccepted,
  onDeclined,
  title = "AI Card Features",
}: Props) {
  const handleAccept = async () => {
    await acceptAiConsent();
    onAccepted();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDeclined}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.iconBadge}>
              <Ionicons name="sparkles" size={ICON_SIZE.lg} color={COLORS.primaryText} />
            </View>
            <Text style={styles.title} accessibilityRole="header">{title}</Text>
            <Text style={styles.subtitle}>Third-party AI notice</Text>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            <Text style={styles.paragraph}>
              Card scanning and the dealer assistant send images or text you provide to{" "}
              <Text style={styles.bold}>Google Gemini</Text> for identification and answers.
            </Text>
            <Text style={styles.paragraph}>
              Data is encrypted in transit. Under Google’s AI terms for this product path, your
              dealer queries are not used to train public models. You can avoid AI features by
              declining and using manual search instead.
            </Text>
            <Tappable
              style={styles.linkRow}
              onPress={() => Linking.openURL("https://rslcards.com/privacy-policy")}
              accessibilityRole="link"
            >
              <Text style={styles.link}>Read our Privacy Policy</Text>
              <Ionicons name="open-outline" size={ICON_SIZE.sm} color={COLORS.primaryText} />
            </Tappable>
          </ScrollView>

          <View style={styles.actions}>
            <Button label="Not now" variant="secondary" onPress={onDeclined} style={{ flex: 1 }} />
            <Button label="Agree & Continue" variant="primary" onPress={handleAccept} style={{ flex: 1.4 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    maxHeight: "80%",
    overflow: "hidden",
  },
  header: { alignItems: "center", paddingTop: 24, paddingHorizontal: 20 },
  iconBadge: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  title: { ...TYPE.title3, color: COLORS.text, textAlign: "center" },
  subtitle: { ...TYPE.footnote, color: COLORS.textSecondary, marginTop: 4, marginBottom: 8 },
  body: { paddingHorizontal: 20, marginTop: 8, maxHeight: 260 },
  paragraph: { ...TYPE.subhead, lineHeight: 21, color: COLORS.textSecondary, marginBottom: 12 },
  bold: { color: COLORS.text, fontWeight: "600" },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, alignSelf: "flex-start" },
  link: { ...TYPE.subhead, color: COLORS.primaryText, fontWeight: "600" },
  actions: { flexDirection: "row", gap: 12, padding: 16, paddingTop: 12 },
});
