import React, { useEffect } from "react";
import { View, Text, StyleSheet, Dimensions, Animated } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNotificationStore, NotificationEvent } from "../stores/useNotificationStore";
import { Ionicons } from "@expo/vector-icons";

import { COLORS, ICON_SIZE, MOTION, RADIUS, TYPE } from "../constants/theme";
import { IconButton } from "./ui/IconButton";
const { width } = Dimensions.get("window");

const getIcon = (type: string, status?: string) => {
  if (status === "processing" || status === "progress") {
    return <Ionicons name="sync-circle" size={ICON_SIZE.lg} color={COLORS.primaryText} />;
  }
  if (status === "completed" || type === "success") {
    return <Ionicons name="checkmark-circle" size={ICON_SIZE.lg} color={COLORS.success} />;
  }
  if (status === "failed" || type === "error") {
    return <Ionicons name="alert-circle" size={ICON_SIZE.lg} color={COLORS.dangerText} />;
  }
  return <Ionicons name="information-circle" size={ICON_SIZE.lg} color={COLORS.primaryText} />;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Dec 5, 2026 · 4:17 PM", or "" when the date is missing or invalid. */
function formatWhen(raw?: string | number | Date | null) {
  if (!raw) return "";
  const d = new Date(raw);
  if (isNaN(d.getTime())) return "";
  let hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} · ${hours}:${minutes} ${ampm}`;
}

const NotificationItem = ({ notification }: { notification: NotificationEvent }) => {
  const dismissToast = useNotificationStore((state) => state.dismissToast);

  useEffect(() => {
    if (notification.status !== "processing" && notification.status !== "progress") {
      const timer = setTimeout(() => {
        dismissToast(notification.id);
      }, 6000);
      return () => clearTimeout(timer);
    }
  }, [notification, dismissToast]);

  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const slideAnim = React.useRef(new Animated.Value(-12)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: MOTION.base,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: MOTION.base,
        useNativeDriver: true,
      })
    ]).start();
  }, [fadeAnim, slideAnim]);

  const when = formatWhen(notification.createdAt || notification.created_at);

  return (
    <Animated.View
      style={[
        styles.toastContainer,
        { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }
      ]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <View style={styles.iconContainer}>
        {getIcon(notification.type, notification.status)}
      </View>
      <View style={styles.textContainer}>
        {notification.title ? (
          <Text style={styles.titleText}>{notification.title}</Text>
        ) : null}
        <Text style={styles.messageText}>{notification.message || notification.body}</Text>
        {when ? <Text style={styles.timeText}>{when}</Text> : null}
      </View>
      <IconButton
        icon="close"
        label="Dismiss notification"
        onPress={() => dismissToast(notification.id)}
        color={COLORS.textSecondary}
        size={ICON_SIZE.md}
        style={styles.closeButton}
      />
    </Animated.View>
  );
};

export function NotificationToaster() {
  const insets = useSafeAreaInsets();
  const notifications = useNotificationStore((state) => state.notifications);
  const visibleToasts = notifications.filter((n) => !n.dismissedToast);

  if (visibleToasts.length === 0) return null;

  return (
    <View style={[styles.container, { top: Math.max(insets.top + 8, 50) }]} pointerEvents="box-none">
      {visibleToasts.map((notif) => (
        <NotificationItem key={notif.id} notification={notif} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 50,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 9999,
  },
  toastContainer: {
    width: width - 32,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 12,
    paddingLeft: 14,
    paddingRight: 4,
    flexDirection: "row",
    alignItems: "flex-start",
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
    marginBottom: 8,
  },
  iconContainer: {
    marginRight: 12,
    paddingTop: 2,
  },
  textContainer: {
    flex: 1,
    paddingTop: 2,
  },
  titleText: {
    ...TYPE.subhead,
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: 2,
  },
  messageText: {
    ...TYPE.footnote,
    color: COLORS.textSecondary,
  },
  timeText: {
    ...TYPE.caption,
    fontWeight: "400",
    color: COLORS.textMuted,
    marginTop: 4,
  },
  closeButton: {
    marginTop: -8,
    marginLeft: 4,
  },
});
