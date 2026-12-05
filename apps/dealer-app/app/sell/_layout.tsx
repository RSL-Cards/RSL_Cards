import { Stack } from "expo-router";

import { COLORS } from "../../src/constants/theme";

export default function SellLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: COLORS.background },
        // The sell steps read as one left-to-right flow on both platforms.
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="scan" />
      <Stack.Screen name="channel" />
      <Stack.Screen name="price" />
      <Stack.Screen name="payment" />
      <Stack.Screen name="confirm" />
    </Stack>
  );
}
