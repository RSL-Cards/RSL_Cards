import { View, Text, ScrollView, StyleSheet, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useState, useCallback } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useNotificationStore } from "../../src/stores/useNotificationStore";
import { apiClient } from "../../src/lib/apiClient";

import { humanizeGradeKeys } from "../../src/utils/format";
import { COLORS, ICON_SIZE, RADIUS, SPACING, TYPE } from "../../src/constants/theme";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { Tappable } from "../../src/components/ui/Tappable";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { FadeInView } from "../../src/components/ui/FadeInView";

const TYPE_CONFIG: Record<string, { icon: keyof typeof Ionicons.glyphMap; accent: string }> = {
  sale:         { icon: "cash-outline",         accent: COLORS.success },
  aging_alert:  { icon: "time-outline",         accent: COLORS.warning },
  ai_narrative: { icon: "sparkles-outline",     accent: COLORS.primaryText },
  price_alert:  { icon: "trending-up-outline",  accent: COLORS.primaryText },
  failed_sync:  { icon: "alert-circle-outline", accent: COLORS.dangerText },
};
const FALLBACK_CONFIG = { icon: "notifications-outline" as const, accent: COLORS.textSecondary };

/** 15% tint of a token color for the icon circle. */
const tint = (color: string) => `${color}26`;

function formatNotificationDate(rawDate?: number | string): string {
  if (!rawDate) return "";
  const d = new Date(rawDate);
  if (isNaN(d.getTime())) return "";

  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const sameYear = d.getFullYear() === new Date().getFullYear();
  const date = `${monthNames[d.getMonth()]} ${d.getDate()}${sameYear ? "" : `, ${d.getFullYear()}`}`;

  let hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;

  return `${date} · ${hours}:${minutes} ${ampm}`;
}

export default function NotificationsScreen() {
  const router = useRouter();
  const notifications = useNotificationStore((s) => s.notifications);
  const markAllAsRead = useNotificationStore((s) => s.markAllAsRead);

  const unread = notifications.filter((n) => n.status !== 'read').length;

  const [refreshing, setRefreshing] = useState(false);
  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 500);
  }, []);

  const handleMarkAllRead = async () => {
    try {
      markAllAsRead();
      await apiClient.patch("/v1/notifications/read-all");
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenHeader
        title="Notifications"
        subtitle={unread > 0 ? `${unread} unread` : undefined}
        leading="back"
        trailing={
          <Tappable
            onPress={handleMarkAllRead}
            accessibilityLabel="Mark all as read"
            style={styles.markAllBtn}
          >
            <Text style={styles.markAll} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.92}>
              Mark all read
            </Text>
          </Tappable>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, notifications.length === 0 && { flexGrow: 1 }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.primaryText}
            colors={[COLORS.primary]}
          />
        }
      >
        {notifications.length === 0 ? (
          <View style={styles.emptyWrap}>
            <EmptyState
              icon="notifications-outline"
              title="No notifications yet"
              message="Sales, price changes and inventory reminders will show up here."
            />
          </View>
        ) : (
          <View style={styles.list}>
            {notifications.map((n, i) => {
              const cfg = TYPE_CONFIG[n.type] ?? FALLBACK_CONFIG;
              const isRead = n.status === 'read';
              return (
                <FadeInView key={n.id} index={i}>
                  <View
                    style={[styles.row, i < notifications.length - 1 && styles.rowDivider]}
                    accessible
                    accessibilityLabel={`${isRead ? "" : "Unread. "}${n.title ?? ""}. ${humanizeGradeKeys(n.body || n.message)}`}
                  >
                    {/* Unread marker */}
                    <View style={styles.dotSlot}>
                      {!isRead && <View style={styles.unreadDot} />}
                    </View>

                    <View style={[styles.iconWrap, { backgroundColor: tint(cfg.accent) }]}>
                      <Ionicons name={cfg.icon} size={ICON_SIZE.md} color={cfg.accent} />
                    </View>

                    <View style={styles.content}>
                      <Text style={[styles.notifTitle, isRead && styles.notifTitleRead]} numberOfLines={1}>
                        {n.title}
                      </Text>
                      <Text style={styles.body} numberOfLines={2}>{humanizeGradeKeys(n.body || n.message)}</Text>
                      <Text style={styles.time}>{formatNotificationDate(n.createdAt || n.created_at)}</Text>
                    </View>
                  </View>
                </FadeInView>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  // Bottom space keeps the last row clear of the floating "Ask RSL" button.
  scrollContent: { paddingHorizontal: 20, paddingTop: SPACING.sm, paddingBottom: 160 },
  markAllBtn: { height: 44, justifyContent: "center", paddingHorizontal: 4 },
  markAll: { ...TYPE.footnote, fontWeight: "600", color: COLORS.primaryText },

  emptyWrap: { flex: 1, justifyContent: "center" },
  list: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 14,
    paddingRight: SPACING.md,
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  dotSlot: { width: 20, alignItems: "center", paddingTop: 16 },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primaryText,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  content:   { flex: 1 },
  notifTitle:{ ...TYPE.callout, fontWeight: "600", color: COLORS.text },
  notifTitleRead: { fontWeight: "500", color: COLORS.textSecondary },
  body:      { ...TYPE.footnote, color: COLORS.textSecondary, marginTop: 2 },
  time:      { ...TYPE.caption, color: COLORS.textMuted, marginTop: 6 },
});
