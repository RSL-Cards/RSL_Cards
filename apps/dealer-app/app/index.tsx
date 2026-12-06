import { useEffect, useState } from "react";
import { Redirect } from "expo-router";
import { View } from "react-native";
import RSLLoader from "../src/components/RSLLoader";
import { useAuthStore } from "../src/stores/authStore";
import { hasSeenIntro } from "../src/lib/introSeen";

import { COLORS } from "../src/constants/theme";
export default function Index() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  // null until we know whether this device has already seen the intro slides.
  const [introSeen, setIntroSeen] = useState<boolean | null>(null);

  useEffect(() => {
    hasSeenIntro().then(setIntroSeen);
  }, []);

  if (!isHydrated || (!isAuthenticated && introSeen === null)) {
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

  return <Redirect href={introSeen ? "/(auth)/welcome" : "/(auth)/intro"} />;
}
