import { Redirect } from "expo-router";
import { View } from "react-native";
import RSLLoader from "../src/components/RSLLoader";
import { useAuthStore } from "../src/stores/authStore";

import { COLORS } from "../src/constants/theme";
export default function Index() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  if (!isHydrated) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: COLORS.background,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <RSLLoader size={80} />
      </View>
    );
  }

  if (isAuthenticated) {
    return <Redirect href="/(tabs)" />;
  }

  return <Redirect href="/(auth)/welcome" />;
}
