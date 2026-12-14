import { Stack, usePathname, useRouter, useSegments } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { View, LogBox, Text, StyleSheet } from "react-native";
import { Button } from "../src/components/ui/Button";

LogBox.ignoreAllLogs();

import { QueryProvider } from "../src/providers/QueryProvider";
import Toast from "react-native-toast-message";
import { useAuthStore } from "../src/stores/authStore";
import { toastConfig } from "../src/components/ToastConfig";
import { AskRslFab } from "../src/components/assistant/AskRslFab";
import { AssistantModal } from "../src/components/assistant/AssistantModal";
import { GlobalSSEProvider } from "../src/components/GlobalSSEProvider";
import { COLORS } from "../src/constants/theme";
import { apiClient } from "../src/lib/apiClient";
import { flush, resetAnalytics, trackScreen } from "../src/lib/analytics";

/**
 * Prevent unhandled JS fatals from escalating into native SIGABRT via
 * expo-updates ErrorRecovery (queue: expo.controller.errorRecoveryQueue).
 * App Review build 38 crashed exclusively on that queue.
 */
if (typeof ErrorUtils !== "undefined") {
  const originalHandler =
    ErrorUtils.getGlobalHandler && ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, isFatal) => {
    console.warn(
      "[GlobalErrorHandler]",
      error?.message || error,
      "isFatal:",
      isFatal
    );
    // Never rethrow fatals into native abort handlers during cold launch.
    if (!isFatal && originalHandler) {
      try {
        originalHandler(error, isFatal);
      } catch {
        // swallow
      }
    }
  });
}

/** Screen views; events go out under the signed-in account (see src/lib/analytics.ts). */
function AnalyticsTracker() {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const lastUserId = useRef<string | null>(null);

  useEffect(() => {
    if (pathname) trackScreen(pathname);
  }, [pathname]);

  useEffect(() => {
    const id = user?.id ?? null;
    // Just signed in: send what waited in the queue (intro, register screens).
    if (id && id !== lastUserId.current) void flush();
    if (!id && lastUserId.current) resetAnalytics();
    lastUserId.current = id;
  }, [user]);

  return null;
}

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isHydrated } = useAuthStore();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!isHydrated) return;
    const firstSegment = segments[0];
    // Allow root index + auth group to own first-paint routing.
    // Do not race Redirect in app/index.tsx with a replace() here.
    const isRootOrAuth =
      !firstSegment || firstSegment === "index" || firstSegment === "(auth)";
    if (!isAuthenticated && !isRootOrAuth) {
      router.replace("/(auth)/login");
    }
  }, [isAuthenticated, isHydrated, segments, router]);

  useEffect(() => {
    if (!isAuthenticated) return;

    const user = useAuthStore.getState().user;

    // Defer push/OneSignal until after first UI paint to avoid native queue
    // contention during App Review cold launches.
    const timer = setTimeout(() => {
      try {
        const userTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (userTz) {
          apiClient
            .patch("/v1/users/me/notification-preferences", { timezone: userTz })
            .catch(() => {});
        }
      } catch {
        // non-fatal
      }

      import("../src/services/notificationService")
        .then(({ notificationService }) => {
          notificationService
            .registerForPushNotificationsAsync()
            .catch(() => {});
          if (user?.id) {
            notificationService.setOneSignalUser(user.id);
          }
        })
        .catch(() => {});
    }, 2000);

    return () => clearTimeout(timer);
  }, [isAuthenticated]);

  return (
    <>
      <AnalyticsTracker />
      {children}
    </>
  );
}

export function ErrorBoundary({
  error,
  retry,
}: {
  error: Error;
  retry: () => void;
}) {
  return (
    <View style={styles.errorRoot}>
      <Text style={styles.errorTitle}>Something went wrong</Text>
      <Text style={styles.errorBody}>
        RSL Cards hit an unexpected problem. Reload to pick up where you left off.
      </Text>
      {!!error?.message && (
        <Text style={styles.errorDetail} numberOfLines={3}>
          {error.message}
        </Text>
      )}
      <Button label="Reload app" onPress={retry} icon="refresh" style={{ minWidth: 200 }} />
    </View>
  );
}

export default function RootLayout() {
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const { isAuthenticated } = useAuthStore();
  const segments = useSegments();
  // The assistant button lives on the four main tabs only, so it never covers
  // a form's bottom button or a flow like buy, sell and onboarding.
  const showAskRsl = isAuthenticated && segments[0] === "(tabs)";

  return (
    <QueryProvider>
      <SafeAreaProvider style={{ flex: 1, backgroundColor: COLORS.background }}>
        <StatusBar style="light" />
        <GlobalSSEProvider>
          <AuthGuard>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: COLORS.background },
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen
                name="buy"
                options={{
                  presentation: "modal",
                  animation: "slide_from_bottom",
                }}
              />
              <Stack.Screen
                name="sell"
                options={{
                  presentation: "modal",
                  animation: "slide_from_bottom",
                }}
              />
              <Stack.Screen
                name="inventory/[id]"
                options={{ animation: "slide_from_right" }}
              />
              <Stack.Screen
                name="listings/index"
                options={{ animation: "slide_from_right" }}
              />
              <Stack.Screen
                name="listings/create"
                options={{ presentation: "modal" }}
              />
              <Stack.Screen
                name="notifications/index"
                options={{ animation: "slide_from_right" }}
              />
            </Stack>
          </AuthGuard>
        </GlobalSSEProvider>
        {showAskRsl && (
          <AskRslFab onPress={() => setIsAssistantOpen(true)} />
        )}
        {isAuthenticated && (
          <AssistantModal
            visible={isAssistantOpen}
            onClose={() => setIsAssistantOpen(false)}
          />
        )}
        <Toast config={toastConfig} />
      </SafeAreaProvider>
    </QueryProvider>
  );
}

const styles = StyleSheet.create({
  bootRoot: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
  },
  errorRoot: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  errorTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 12,
  },
  errorBody: {
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: "center",
    marginBottom: 12,
    lineHeight: 20,
  },
  errorDetail: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: "center",
    marginBottom: 24,
  },
});
