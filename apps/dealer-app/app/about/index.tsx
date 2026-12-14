import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Linking,
  StyleSheet,
  Image,
  RefreshControl,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { COLORS, SPACING, RADIUS, TYPE, ICON_SIZE } from "../../src/constants/theme";
import { Tappable } from "../../src/components/ui/Tappable";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { SectionLabel } from "../../src/components/ui/SectionLabel";
import { FadeInView } from "../../src/components/ui/FadeInView";

const PLATFORM_FEATURES = [
  {
    icon: "scan-outline" as const,
    title: "Scan cards",
    desc: "Take a photo or scan a slab and the app fills in the player, year, set and grade.",
  },
  {
    icon: "layers-outline" as const,
    title: "Track inventory and profit",
    desc: "See what you own, what you paid, what it's worth now and what you made on each sale.",
  },
  {
    icon: "storefront-outline" as const,
    title: "Log card shows",
    desc: "Open a show, record buys, sales, trades and expenses, and see your totals when you close it.",
  },
  {
    icon: "pricetag-outline" as const,
    title: "List on eBay",
    desc: "Put cards up for sale on eBay from your phone and see when they sell.",
  },
  {
    icon: "notifications-outline" as const,
    title: "Get alerts",
    desc: "Hear about price jumps, cards that have sat too long, and a weekly summary every Sunday.",
  },
];

const QUICK_LINKS = [
  { icon: "globe-outline" as const, label: "Website", sub: "rslcards.com", url: "https://rslcards.com" },
  { icon: "mail-outline" as const, label: "Dealer support", sub: "rslcards.com/support", url: "https://rslcards.com/support" },
  { icon: "document-text-outline" as const, label: "Terms and conditions", sub: "rslcards.com/terms&conditions", url: "https://rslcards.com/terms&conditions" },
  { icon: "shield-checkmark-outline" as const, label: "Privacy policy", sub: "rslcards.com/privacy-policy", url: "https://rslcards.com/privacy-policy" },
];

export default function AboutScreen() {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const version = Constants.expoConfig?.version ?? "1.0.0";

  const handleRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 600);
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenHeader title="About" leading="back" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.primaryText}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* App identity */}
        <View style={styles.hero}>
          <Image
            source={require("../../assets/rslicon.jpeg")}
            style={styles.logo}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
          <Text style={styles.appName} accessibilityRole="header">
            RSL Cards
          </Text>
          <Text style={styles.tagline}>
            Buy, sell and keep track of sports cards, at shows and online.
          </Text>
          <Text style={styles.version}>Version {version}</Text>
        </View>

        {/* What it helps with */}
        <SectionLabel>What it helps with</SectionLabel>
        <View style={styles.card}>
          {PLATFORM_FEATURES.map((item, idx, arr) => (
            <FadeInView key={item.title} index={idx}>
              <View style={[styles.featureRow, idx < arr.length - 1 && styles.divider]}>
                <View style={styles.iconWrap}>
                  <Ionicons name={item.icon} size={ICON_SIZE.md} color={COLORS.primaryText} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.featureTitle}>{item.title}</Text>
                  <Text style={styles.featureDesc}>{item.desc}</Text>
                </View>
              </View>
            </FadeInView>
          ))}
        </View>

        {/* Links */}
        <SectionLabel>Links</SectionLabel>
        <View style={styles.card}>
          {QUICK_LINKS.map((link, idx, arr) => {
            const label = link.label;
            return (
              <Tappable
                key={link.label}
                onPress={() => Linking.openURL(link.url)}
                pressScale={0.98}
                hitSlop={0}
                accessibilityRole="link"
                accessibilityLabel={label}
                accessibilityHint="Opens in your browser"
                style={[styles.linkRow, idx < arr.length - 1 && styles.divider]}
              >
                <Ionicons name={link.icon} size={ICON_SIZE.md} color={COLORS.textSecondary} style={styles.linkIcon} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.linkLabel}>{label}</Text>
                  <Text style={styles.linkSub} numberOfLines={1}>
                    {link.sub}
                  </Text>
                </View>
                <Ionicons name="open-outline" size={ICON_SIZE.sm} color={COLORS.textMuted} />
              </Tappable>
            );
          })}
        </View>

        <Text style={styles.footer}>© {new Date().getFullYear()} Reddy Sherrer Lane LLC</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  // Bottom space keeps the last link clear of the floating "Ask RSL" button.
  scrollContent: { paddingHorizontal: 20, paddingBottom: 160 },
  hero: {
    alignItems: "center",
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  logo: {
    width: 72,
    height: 72,
    borderRadius: RADIUS.lg,
  },
  appName: { ...TYPE.title2, color: COLORS.text, marginTop: 12 },
  tagline: {
    ...TYPE.callout,
    color: COLORS.textSecondary,
    textAlign: "center",
    marginTop: 4,
    maxWidth: 300,
  },
  version: { ...TYPE.footnote, ...TYPE.tabular, color: COLORS.textMuted, marginTop: 8 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: SPACING.md,
    gap: 12,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: `${COLORS.primary}26`,
    alignItems: "center",
    justifyContent: "center",
  },
  featureTitle: { ...TYPE.callout, fontWeight: "600", color: COLORS.text },
  featureDesc: { ...TYPE.footnote, color: COLORS.textSecondary, marginTop: 2 },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 60,
    paddingVertical: 10,
    paddingHorizontal: SPACING.md,
  },
  linkIcon: { width: 24, textAlign: "center", marginRight: 12 },
  linkLabel: { ...TYPE.callout, fontWeight: "500", color: COLORS.text },
  linkSub: { ...TYPE.caption, color: COLORS.textMuted, marginTop: 2 },
  footer: { ...TYPE.caption, color: COLORS.textMuted, textAlign: "center", marginTop: SPACING.xl },
});
