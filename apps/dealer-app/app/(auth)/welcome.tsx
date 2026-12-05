import { SafeAreaView } from 'react-native-safe-area-context';
import { View, Text, StyleSheet, Image, Platform } from 'react-native'
import { useRouter } from 'expo-router'
import { AntDesign } from '@expo/vector-icons'
import { useGoogleAuth, useAppleAuth } from "../../src/hooks/useAuth";
import { COLORS, RADIUS, TYPE } from "../../src/constants/theme";
import { Button } from "../../src/components/ui/Button";
import { Tappable } from "../../src/components/ui/Tappable";
import { FadeInView } from "../../src/components/ui/FadeInView";

export default function WelcomeScreen() {
  const router = useRouter()
  const { promptGoogleSignIn, request } = useGoogleAuth();
  const { signInWithApple } = useAppleAuth();
  return (
    <SafeAreaView style={styles.container}>
      {/* Logo */}
      <FadeInView style={styles.centerContent} offset={12}>
        <Image
          source={process.env.EXPO_PUBLIC_LOGO_URL ? { uri: process.env.EXPO_PUBLIC_LOGO_URL } : require('../../assets/rslicon.jpeg')}
          style={styles.logo}
          resizeMode="contain"
          accessibilityLabel="RSL Cards"
        />
        <Text style={styles.tagline}>Run. Sell. Log.</Text>
      </FadeInView>

      {/* Actions */}
      <FadeInView style={styles.bottomSection} delay={120}>
        <Button
          label="Create Account"
          variant="primary"
          onPress={() => router.push('/(auth)/register')}
        />

        <Button
          label="Sign In"
          variant="secondary"
          onPress={() => router.push('/(auth)/login')}
          style={{ marginTop: 12 }}
        />

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or</Text>
          <View style={styles.dividerLine} />
        </View>

        <Tappable
          style={styles.socialBtn}
          disabled={!request}
          onPress={() => promptGoogleSignIn()}
          accessibilityLabel="Continue with Google"
        >
          <AntDesign name="google" size={18} color={COLORS.text} />
          <Text style={styles.socialBtnText}>Continue with Google</Text>
        </Tappable>

        {Platform.OS === "ios" && (
          <Tappable
            style={[styles.socialBtn, { marginTop: 12 }]}
            onPress={signInWithApple}
            accessibilityLabel="Continue with Apple"
          >
            <AntDesign name="apple" size={18} color={COLORS.text} />
            <Text style={styles.socialBtnText}>Continue with Apple</Text>
          </Tappable>
        )}
      </FadeInView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'space-between',
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 144,
    height: 144,
    borderRadius: RADIUS.xl,
  },
  tagline: {
    ...TYPE.subhead,
    color: COLORS.textSecondary,
    letterSpacing: 2,
    marginTop: 16,
  },
  bottomSection: {
    paddingBottom: 24,
    paddingHorizontal: 20,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    ...TYPE.footnote,
    color: COLORS.textMuted,
    marginHorizontal: 12,
  },
  socialBtn: {
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  socialBtnText: {
    ...TYPE.headline,
    fontSize: 15,
    color: COLORS.text,
  },
})
