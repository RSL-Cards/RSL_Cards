import { SafeAreaView } from "react-native-safe-area-context";
import { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  Switch,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Linking,
  AppState,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../src/lib/apiClient";
import Toast from "react-native-toast-message";
import { COLORS, SPACING, RADIUS, TYPE, ICON_SIZE } from "../../src/constants/theme";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { SectionLabel } from "../../src/components/ui/SectionLabel";
import { Skeleton } from "../../src/components/ui/Skeleton";
import { Button } from "../../src/components/ui/Button";
import { notificationService } from "../../src/services/notificationService";

interface ChannelPrefs {
  push: boolean;
  email: boolean;
}

interface NotificationPreferences {
  priceSpikes: ChannelPrefs;
  inventoryAging: ChannelPrefs;
  failedSync: ChannelPrefs;
  newSales: ChannelPrefs;
  weeklyReport: ChannelPrefs;
  dailyLogs: ChannelPrefs;
}

const DEFAULT_PREFS: NotificationPreferences = {
  priceSpikes: { push: true, email: true },
  inventoryAging: { push: false, email: true },
  failedSync: { push: true, email: false },
  newSales: { push: true, email: true },
  weeklyReport: { push: false, email: true },
  dailyLogs: { push: true, email: true },
};

const SECTIONS = [
  {
    title: "Alerts",
    items: [
      {
        key: "priceSpikes" as keyof NotificationPreferences,
        icon: "trending-up-outline" as const,
        iconColor: COLORS.primaryText,
        label: "Price jumps",
        description: "When a card you own goes up 10% or more in value.",
      },
      {
        key: "inventoryAging" as keyof NotificationPreferences,
        icon: "time-outline" as const,
        iconColor: COLORS.warning,
        label: "Cards sitting too long",
        description: "When a card has been in your inventory for more than 60 days.",
      },
      {
        key: "failedSync" as keyof NotificationPreferences,
        icon: "cloud-offline-outline" as const,
        iconColor: COLORS.dangerText,
        label: "eBay listing problems",
        description: "When a listing doesn't make it to eBay.",
      },
    ],
  },
  {
    title: "Sales and reports",
    items: [
      {
        key: "newSales" as keyof NotificationPreferences,
        icon: "cash-outline" as const,
        iconColor: COLORS.success,
        label: "New sales and payouts",
        description: "When a card sells or a payout arrives.",
      },
      {
        key: "weeklyReport" as keyof NotificationPreferences,
        icon: "bar-chart-outline" as const,
        iconColor: COLORS.primaryText,
        label: "Weekly report",
        description: "Your sales and margins, every Sunday at 9:00 AM.",
      },
      {
        key: "dailyLogs" as keyof NotificationPreferences,
        icon: "calendar-outline" as const,
        iconColor: COLORS.primaryText,
        label: "Close-your-show reminder",
        description: "At 11:00 PM if a show is still open.",
      },
    ],
  },
];

async function fetchPreferences(): Promise<NotificationPreferences> {
  const { data } = await apiClient.get<{ notification_preferences?: Partial<NotificationPreferences> }>(
    "/v1/users/me/notification-preferences"
  );
  const raw = data.notification_preferences ?? {};
  return {
    priceSpikes: raw.priceSpikes ?? DEFAULT_PREFS.priceSpikes,
    inventoryAging: raw.inventoryAging ?? DEFAULT_PREFS.inventoryAging,
    failedSync: raw.failedSync ?? DEFAULT_PREFS.failedSync,
    newSales: raw.newSales ?? DEFAULT_PREFS.newSales,
    weeklyReport: raw.weeklyReport ?? DEFAULT_PREFS.weeklyReport,
    dailyLogs: raw.dailyLogs ?? {
      push: (raw as any).notify_daily_close_push !== false,
      email: (raw as any).notify_daily_close_email !== false,
    },
  };
}

async function savePreferences(prefs: NotificationPreferences): Promise<void> {
  await apiClient.patch("/v1/users/me/notification-preferences", {
    notification_preferences: prefs,
  });
}

export default function NotificationPreferencesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: serverPrefs, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["notification-preferences"],
    queryFn: fetchPreferences,
  });

  const [prefs, setPrefs] = useState<NotificationPreferences>(DEFAULT_PREFS);

  // Whether this phone lets RSL Cards show notifications at all. Re-checked when
  // the app comes back from the system settings screen.
  const [permission, setPermission] = useState<{ granted: boolean; canAskAgain: boolean } | null>(null);
  const [isTurningOn, setIsTurningOn] = useState(false);
  useEffect(() => {
    const check = () => notificationService.getNotificationPermission().then(setPermission);
    check();
    const sub = AppState.addEventListener("change", (state) => state === "active" && check());
    return () => sub.remove();
  }, []);

  const turnOnNotifications = async () => {
    if (permission && !permission.canAskAgain) {
      // The system won't show the prompt again; only the phone's settings can change it.
      Linking.openSettings();
      return;
    }
    setIsTurningOn(true);
    await notificationService.registerForPushNotificationsAsync({ prompt: true });
    setPermission(await notificationService.getNotificationPermission());
    setIsTurningOn(false);
  };

  useEffect(() => {
    if (serverPrefs) setPrefs(serverPrefs);
  }, [serverPrefs]);

  const { mutate: save, isPending: isSaving } = useMutation({
    mutationFn: savePreferences,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-preferences"] });
      Toast.show({ type: "success", text1: "Preferences updated" });
    },
    onError: () => {
      Toast.show({ type: "error", text1: "Failed to update preferences" });
    },
  });

  const toggle = (key: keyof NotificationPreferences, channel: "push" | "email") => {
    const current = prefs[key] || DEFAULT_PREFS[key] || { push: true, email: true };
    const updated: NotificationPreferences = {
      ...DEFAULT_PREFS,
      ...prefs,
      [key]: {
        push: channel === "push" ? !current.push : (current.push ?? true),
        email: channel === "email" ? !current.email : (current.email ?? true),
      },
    };
    setPrefs(updated);
    save(updated);
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <ScreenHeader title="Notifications" leading="back" />
        <View style={styles.scrollContent}>
          <Skeleton width="70%" height={14} style={{ marginTop: SPACING.sm }} />
          {[0, 1].map((section) => (
            <View key={section}>
              <Skeleton width={120} height={12} style={{ marginTop: SPACING.lg, marginBottom: 12 }} />
              <View style={styles.card}>
                {[0, 1, 2].map((row) => (
                  <View key={row} style={[styles.item, row < 2 && styles.itemDivider]}>
                    <View style={styles.itemHeader}>
                      <Skeleton width={36} height={36} radius={18} />
                      <View style={{ flex: 1, gap: 8, marginLeft: 12 }}>
                        <Skeleton width="55%" height={14} />
                        <Skeleton width="85%" height={12} />
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenHeader
        title="Notifications"
        leading="back"
        trailing={
          isSaving ? (
            <View style={styles.savingSlot} accessibilityLabel="Saving">
              <ActivityIndicator size="small" color={COLORS.textMuted} />
            </View>
          ) : null
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={COLORS.primaryText}
            colors={[COLORS.primary]}
          />
        }
      >
        <Text style={styles.intro}>
          Choose how you hear about each thing. Changes save as soon as you flip a switch.
        </Text>

        {permission && !permission.granted && (
          <View style={styles.permissionCard} accessibilityRole="summary">
            <View style={styles.permissionIcon}>
              <Ionicons name="notifications-off-outline" size={ICON_SIZE.md} color={COLORS.warning} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.permissionTitle}>Notifications are off</Text>
              <Text style={styles.permissionBody}>
                Turn them on to hear about sales, price jumps and open shows on this phone.
              </Text>
              <Button
                label={permission.canAskAgain ? "Turn on notifications" : "Open phone settings"}
                size="sm"
                loading={isTurningOn}
                onPress={turnOnNotifications}
                style={{ marginTop: 12, alignSelf: "flex-start" }}
              />
            </View>
          </View>
        )}

        {SECTIONS.map((section) => (
          <View key={section.title}>
            <SectionLabel>{section.title}</SectionLabel>

            <View style={styles.card}>
              {section.items.map((item, idx) => {
                const channelPref = prefs[item.key] ?? { push: false, email: false };
                const isLast = idx === section.items.length - 1;

                return (
                  <View key={item.key} style={[styles.item, !isLast && styles.itemDivider]}>
                    <View style={styles.itemHeader}>
                      <View style={[styles.iconWrap, { backgroundColor: `${item.iconColor}26` }]}>
                        <Ionicons name={item.icon} size={ICON_SIZE.md} color={item.iconColor} />
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={styles.itemTitle}>{item.label}</Text>
                        <Text style={styles.itemDesc}>{item.description}</Text>
                      </View>
                    </View>

                    <View style={styles.togglesRow}>
                      <View style={styles.toggleCell}>
                        <Ionicons
                          name="phone-portrait-outline"
                          size={ICON_SIZE.sm}
                          color={channelPref.push ? COLORS.text : COLORS.textMuted}
                        />
                        <Text style={[styles.toggleLabel, channelPref.push && styles.toggleLabelOn]}>Push</Text>
                        <Switch
                          value={channelPref.push}
                          onValueChange={() => toggle(item.key, "push")}
                          trackColor={SWITCH_TRACK}
                          thumbColor={COLORS.white}
                          ios_backgroundColor={COLORS.surfaceRaised}
                          accessibilityLabel={`${item.label}, push notifications`}
                        />
                      </View>

                      <View style={styles.toggleCell}>
                        <Ionicons
                          name="mail-outline"
                          size={ICON_SIZE.sm}
                          color={channelPref.email ? COLORS.text : COLORS.textMuted}
                        />
                        <Text style={[styles.toggleLabel, channelPref.email && styles.toggleLabelOn]}>Email</Text>
                        <Switch
                          value={channelPref.email}
                          onValueChange={() => toggle(item.key, "email")}
                          trackColor={SWITCH_TRACK}
                          thumbColor={COLORS.white}
                          ios_backgroundColor={COLORS.surfaceRaised}
                          accessibilityLabel={`${item.label}, email`}
                        />
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        ))}

        {/* Footer info note */}
        <View style={styles.footerNote}>
          <Ionicons name="information-circle-outline" size={ICON_SIZE.sm} color={COLORS.textMuted} />
          <Text style={styles.footerText}>
            Push alerts also need notifications turned on for RSL Cards in your phone's settings.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** One "on" color for every switch on this screen. */
const SWITCH_TRACK = { false: COLORS.surfaceRaised, true: COLORS.success };

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  // Bottom space keeps the footer clear of the floating "Ask RSL" button.
  scrollContent: { paddingHorizontal: 20, paddingBottom: 160 },
  permissionCard: {
    flexDirection: "row",
    gap: 12,
    padding: 16,
    marginTop: 16,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: "rgba(251,191,36,0.35)",
  },
  permissionIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(251,191,36,0.12)",
  },
  permissionTitle: { ...TYPE.headline, color: COLORS.text },
  permissionBody: { ...TYPE.footnote, color: COLORS.textSecondary, marginTop: 2 },
  savingSlot: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  intro: { ...TYPE.subhead, color: COLORS.textSecondary, marginTop: SPACING.sm },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  item: { paddingTop: SPACING.md, paddingBottom: 8, paddingHorizontal: SPACING.md },
  itemDivider: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  itemHeader: { flexDirection: "row", alignItems: "flex-start" },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  itemTitle: { ...TYPE.callout, fontWeight: "600", color: COLORS.text },
  itemDesc: { ...TYPE.footnote, color: COLORS.textSecondary, marginTop: 2 },
  // Switches line up under the title text (icon 36 + gap 12).
  togglesRow: {
    flexDirection: "row",
    marginLeft: 48,
    marginTop: 4,
    gap: SPACING.md,
  },
  toggleCell: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    gap: 6,
  },
  toggleLabel: { ...TYPE.footnote, fontWeight: "500", color: COLORS.textMuted, flex: 1 },
  toggleLabelOn: { color: COLORS.text },
  footerNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: SPACING.lg,
    paddingHorizontal: 4,
  },
  footerText: { ...TYPE.caption, fontWeight: "400", color: COLORS.textMuted, flex: 1 },
});
