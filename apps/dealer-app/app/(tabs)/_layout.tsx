import { Tabs, Redirect } from "expo-router";
import { View, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useAuthStore } from "../../src/stores/authStore";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, ICON_SIZE } from "../../src/constants/theme";
import { Tappable } from "../../src/components/ui/Tappable";

const TABS = [
  { name: "index", icon: "home", label: "Home" },
  { name: "inventory", icon: "albums", label: "Inventory" },
  null, // centre BUY button
  { name: "reports", icon: "stats-chart", label: "Reports" },
  { name: "more", icon: "ellipsis-horizontal-circle", label: "More" },
] as const;

function CustomTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.background,
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
        paddingBottom: Math.max(insets.bottom, 12),
        paddingTop: 8,
        paddingHorizontal: 8,
      }}
    >
      {TABS.map((tab) => {
        if (tab === null) {
          return (
            <Tappable
              key="buy-center"
              haptic="press"
              pressScale={0.92}
              accessibilityLabel="Buy a card"
              onPress={() => router.push("/buy/scan")}
              style={{ flex: 1, alignItems: "center", justifyContent: "center", marginTop: -18 }}
            >
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 28,
                  backgroundColor: COLORS.primary,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 4,
                  borderColor: COLORS.background,
                }}
              >
                <Ionicons name="add" size={30} color={COLORS.white} />
              </View>
              <Text style={{ marginTop: 2, fontSize: 12, fontWeight: "600", color: COLORS.textSecondary }}>Buy</Text>
            </Tappable>
          );
        }

        const routeIndex = state.routes.findIndex((r: any) => r.name === tab.name);
        const isActive = state.index === routeIndex;
        const color = isActive ? COLORS.text : COLORS.textMuted;

        return (
          <Tappable
            key={tab.name}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: isActive }}
            pressScale={0.92}
            onPress={() => {
              if (!isActive) navigation.navigate(tab.name);
            }}
            style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 4, minHeight: 48 }}
          >
            <Ionicons
              name={(isActive ? tab.icon : `${tab.icon}-outline`) as any}
              size={ICON_SIZE.lg}
              color={isActive ? COLORS.brand : color}
            />
            <Text style={{ marginTop: 3, fontSize: 12, fontWeight: isActive ? "600" : "500", color }}>
              {tab.label}
            </Text>
          </Tappable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  if (isHydrated && !isAuthenticated) {
    return <Redirect href="/(auth)/welcome" />;
  }

  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="inventory" />
      <Tabs.Screen name="reports" />
      <Tabs.Screen name="more" />
    </Tabs>
  );
}
