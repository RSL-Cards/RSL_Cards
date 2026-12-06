import { Stack } from 'expo-router'

import { COLORS } from "../../src/constants/theme";
export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COLORS.background } }}>
      <Stack.Screen name="intro" options={{ animation: "fade" }} />
      <Stack.Screen name="welcome" />
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="onboarding/sports" />
      <Stack.Screen name="onboarding/sell-methods" />
      <Stack.Screen name="onboarding/payment-setup" />
      <Stack.Screen name="onboarding/tutorial" />
    </Stack>
  )
}
