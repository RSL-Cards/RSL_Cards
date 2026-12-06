import { SafeAreaView } from "react-native-safe-area-context";
import { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TextInputProps,
  StyleProp,
  TextStyle,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Linking,
} from "react-native";
import { useRouter } from "expo-router";
import { useLogin, useSendLoginOtp, useLoginWithOtp, useGoogleAuth, useAppleAuth } from "../../src/hooks/useAuth";
import { AntDesign, Ionicons } from "@expo/vector-icons";

import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../../src/constants/theme";
import { Button } from "../../src/components/ui/Button";
import { IconButton } from "../../src/components/ui/IconButton";
import { Tappable } from "../../src/components/ui/Tappable";

type FieldProps = TextInputProps & {
  label: string;
  /** When set, the field shows an eye button that reveals the password. */
  onToggleReveal?: () => void;
  revealed?: boolean;
  inputStyle?: StyleProp<TextStyle>;
};

/** Overline label + 48pt input on surface; border lightens while focused. */
function Field({ label, onToggleReveal, revealed, inputStyle, onFocus, onBlur, editable, ...rest }: FieldProps) {
  const [focused, setFocused] = useState(false);
  const hasToggle = !!onToggleReveal;
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.inputWrap,
          hasToggle && { paddingRight: 2 },
          focused && styles.inputWrapFocused,
          editable === false && styles.inputWrapDisabled,
        ]}
      >
        <TextInput
          {...rest}
          editable={editable}
          secureTextEntry={hasToggle ? !revealed : rest.secureTextEntry}
          placeholderTextColor={COLORS.textMuted}
          selectionColor={COLORS.primaryText}
          accessibilityLabel={label}
          style={[styles.input, inputStyle]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
        />
        {hasToggle && (
          <IconButton
            icon={revealed ? "eye-off-outline" : "eye-outline"}
            label={revealed ? "Hide password" : "Show password"}
            onPress={onToggleReveal!}
            color={COLORS.textSecondary}
            size={ICON_SIZE.md}
          />
        )}
      </View>
    </View>
  );
}

export default function LoginScreen() {
  const router = useRouter();
  const [authMethod, setAuthMethod] = useState<"password" | "otp">("otp");
  const [otpStep, setOtpStep] = useState<"email" | "code">("email");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [timerSeconds, setTimerSeconds] = useState(300);

  const { mutate: loginWithPassword, isPending: isPendingPassword, error: passwordError } = useLogin();
  const { mutate: sendLoginOtp, isPending: isPendingSendOtp, error: sendOtpError } = useSendLoginOtp();
  const { mutate: loginWithOtp, isPending: isPendingOtpLogin, error: otpLoginError } = useLoginWithOtp();
  const { promptGoogleSignIn } = useGoogleAuth();
  const { signInWithApple } = useAppleAuth();

  const handleGoogleSignIn = () => {
    if (!acceptedTerms) {
      setValidationError("You must agree to the Terms & Conditions and Privacy Policy.");
      return;
    }
    setValidationError("");
    promptGoogleSignIn();
  };

  const handleAppleSignIn = () => {
    if (!acceptedTerms) {
      setValidationError("You must agree to the Terms & Conditions and Privacy Policy.");
      return;
    }
    setValidationError("");
    signInWithApple();
  };

  useEffect(() => {
    let interval: any = null;
    if (authMethod === "otp" && otpStep === "code" && timerSeconds > 0) {
      interval = setInterval(() => {
        setTimerSeconds((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [authMethod, otpStep, timerSeconds]);

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const apiError =
    (passwordError as any)?.response?.data?.message ||
    (sendOtpError as any)?.response?.data?.message ||
    (otpLoginError as any)?.response?.data?.message ||
    null;
  const displayError = validationError || apiError;

  const handlePasswordSignIn = () => {
    if (!email || !password) {
      setValidationError("Please enter your email and password.");
      return;
    }
    if (!acceptedTerms) {
      setValidationError("You must agree to the Terms & Conditions and Privacy Policy.");
      return;
    }
    setValidationError("");
    loginWithPassword({ email: email.trim().toLowerCase(), password });
  };

  const handleSendLoginOtp = () => {
    if (!email) {
      setValidationError("Please enter your email address.");
      return;
    }
    if (!acceptedTerms) {
      setValidationError("You must agree to the Terms & Conditions and Privacy Policy.");
      return;
    }
    setValidationError("");
    sendLoginOtp(
      { email: email.trim().toLowerCase() },
      {
        onSuccess: () => {
          setOtpStep("code");
          setTimerSeconds(300);
        },
      }
    );
  };

  const handleVerifyOtpSignIn = () => {
    if (!otp || otp.length !== 6) {
      setValidationError("Enter the 6-digit code from your email.");
      return;
    }
    setValidationError("");
    loginWithOtp({ email: email.trim().toLowerCase(), otp: otp.trim() });
  };

  const handleResendOtp = () => {
    setValidationError("");
    sendLoginOtp(
      { email: email.trim().toLowerCase() },
      {
        onSuccess: () => {
          setTimerSeconds(300);
        },
      }
    );
  };

  const isBusy = isPendingPassword || isPendingSendOtp || isPendingOtpLogin;
  const resendLocked = isPendingSendOtp || timerSeconds > 240;

  const termsRow = (
    <Tappable
      style={styles.termsRow}
      onPress={() => setAcceptedTerms(!acceptedTerms)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: acceptedTerms }}
      pressScale={0.99}
    >
      <View style={[styles.checkbox, acceptedTerms && styles.checkboxChecked]}>
        {acceptedTerms && <Ionicons name="checkmark" size={ICON_SIZE.sm} color={COLORS.white} />}
      </View>
      <Text style={styles.termsText}>
        I agree to the{" "}
        <Text
          style={styles.termsLink}
          onPress={(e) => {
            e.stopPropagation();
            Linking.openURL("https://rslcards.com/terms&conditions");
          }}
        >
          Terms &amp; Conditions
        </Text>{" "}
        and{" "}
        <Text
          style={styles.termsLink}
          onPress={(e) => {
            e.stopPropagation();
            Linking.openURL("https://rslcards.com/privacy-policy");
          }}
        >
          Privacy Policy
        </Text>
      </Text>
    </Tappable>
  );

  const errorRow = displayError ? (
    <View style={styles.errorRow} accessibilityLiveRegion="polite">
      <Ionicons name="alert-circle" size={ICON_SIZE.sm} color={COLORS.dangerText} />
      <Text style={styles.errorText}>{displayError}</Text>
    </View>
  ) : null;

  const socialButtons = (
    <>
      <Tappable style={styles.socialBtn} onPress={handleGoogleSignIn} accessibilityLabel="Sign in with Google">
        <AntDesign name="google" size={18} color={COLORS.text} />
        <Text style={styles.socialBtnText}>Sign In with Google</Text>
      </Tappable>

      {Platform.OS === "ios" && (
        <Tappable style={styles.socialBtn} onPress={handleAppleSignIn} accessibilityLabel="Sign in with Apple">
          <AntDesign name="apple" size={18} color={COLORS.text} />
          <Text style={styles.socialBtnText}>Sign In with Apple</Text>
        </Tappable>
      )}
    </>
  );

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.topBar}>
          <IconButton
            icon="chevron-back"
            label="Back"
            onPress={() => {
              if (authMethod === "otp" && otpStep === "code") {
                setOtpStep("email");
              } else {
                router.back();
              }
            }}
          />
        </View>

        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.content}>
            <Text style={styles.title} accessibilityRole="header">Sign In</Text>
            <Text style={styles.subtitle}>Welcome back, dealer</Text>

            {/* Auth method switcher */}
            <View style={styles.segment} accessibilityRole="tablist">
              {([
                { key: "password", label: "Password" },
                { key: "otp", label: "Email code" },
              ] as const).map((opt) => {
                const active = authMethod === opt.key;
                return (
                  <Tappable
                    key={opt.key}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    pressScale={0.98}
                    onPress={() => {
                      setAuthMethod(opt.key);
                      setValidationError("");
                    }}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{opt.label}</Text>
                  </Tappable>
                );
              })}
            </View>

            {authMethod === "password" ? (
              <View style={styles.form}>
                <Field
                  label="Email address"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                />

                <View style={{ height: 20 }} />

                <Field
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Your password"
                  autoComplete="password"
                  revealed={showPw}
                  onToggleReveal={() => setShowPw(!showPw)}
                />

                <Tappable
                  style={styles.forgotBtn}
                  onPress={() => router.push("/(auth)/forgot-password")}
                >
                  <Text style={styles.forgotText}>Forgot password?</Text>
                </Tappable>

                {termsRow}
                {errorRow}

                <Button
                  label="Sign In"
                  variant="primary"
                  onPress={handlePasswordSignIn}
                  loading={isBusy}
                  style={{ marginTop: 24 }}
                />

                {socialButtons}
              </View>
            ) : (
              <View style={styles.form}>
                <Field
                  label="Email address"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  editable={otpStep === "email"}
                />

                {otpStep === "code" && (
                  <>
                    <View style={{ height: 20 }} />
                    <Field
                      label="6-digit code"
                      value={otp}
                      onChangeText={(val) => setOtp(val.replace(/[^0-9]/g, "").slice(0, 6))}
                      placeholder="000000"
                      keyboardType="number-pad"
                      maxLength={6}
                      autoFocus
                      textContentType="oneTimeCode"
                      inputStyle={styles.codeInput}
                    />

                    <View style={styles.timerRow}>
                      <Text style={styles.timerText}>
                        Code expires in{" "}
                        <Text style={styles.timerValue}>{formatTimer(timerSeconds)}</Text>
                      </Text>
                      <Tappable
                        onPress={handleResendOtp}
                        disabled={resendLocked}
                        style={styles.resendBtn}
                      >
                        <Text style={[styles.linkText, resendLocked && { color: COLORS.textMuted }]}>
                          Resend code
                        </Text>
                      </Tappable>
                    </View>
                  </>
                )}

                {termsRow}
                {errorRow}

                {otpStep === "email" ? (
                  <Button
                    label="Send Login Code"
                    variant="primary"
                    onPress={handleSendLoginOtp}
                    loading={isPendingSendOtp}
                    style={{ marginTop: 24 }}
                  />
                ) : (
                  <Button
                    label="Verify & Sign In"
                    variant="primary"
                    onPress={handleVerifyOtpSignIn}
                    loading={isPendingOtpLogin}
                    style={{ marginTop: 24 }}
                  />
                )}

                {socialButtons}
              </View>
            )}

            <Tappable
              style={styles.createRow}
              onPress={() => router.push("/(auth)/register")}
            >
              <Text style={styles.createText}>
                Don't have an account?{" "}
                <Text style={{ color: COLORS.primaryText, fontWeight: "600" }}>Create one</Text>
              </Text>
            </Tappable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  topBar: { height: 56, paddingHorizontal: 8, justifyContent: "center" },
  content: { paddingHorizontal: 20, paddingTop: 8, flex: 1 },
  title: { ...TYPE.title1, color: COLORS.text },
  subtitle: { ...TYPE.subhead, color: COLORS.textSecondary, marginTop: 6 },
  segment: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 4,
    marginTop: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  segmentBtn: {
    flex: 1,
    height: 40,
    borderRadius: RADIUS.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentBtnActive: {
    backgroundColor: COLORS.surfaceRaised,
  },
  segmentText: {
    ...TYPE.subhead,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  segmentTextActive: {
    color: COLORS.text,
  },
  form: { marginTop: 24 },
  label: {
    ...TYPE.overline,
    color: COLORS.textMuted,
    marginBottom: 8,
  },
  inputWrap: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingLeft: 16,
    paddingRight: 16,
  },
  inputWrapFocused: {
    borderColor: COLORS.textSecondary,
  },
  inputWrapDisabled: {
    opacity: 0.6,
  },
  input: {
    flex: 1,
    height: "100%",
    color: COLORS.text,
    fontSize: 16,
    paddingVertical: 0,
  },
  codeInput: {
    textAlign: "center",
    letterSpacing: 8,
    fontSize: 22,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  forgotBtn: {
    alignSelf: "flex-end",
    minHeight: 44,
    justifyContent: "center",
    marginTop: 4,
  },
  forgotText: { ...TYPE.footnote, fontWeight: "600", color: COLORS.primaryText },
  termsRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: 16,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 12,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.xs,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  checkboxChecked: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  termsText: {
    ...TYPE.footnote,
    lineHeight: 20,
    color: COLORS.textSecondary,
    flex: 1,
  },
  termsLink: {
    color: COLORS.text,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 12,
  },
  errorText: {
    ...TYPE.footnote,
    color: COLORS.dangerText,
    flex: 1,
  },
  socialBtn: {
    marginTop: 12,
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  socialBtnText: { ...TYPE.headline, fontSize: 15, color: COLORS.text },
  timerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  timerText: { ...TYPE.footnote, color: COLORS.textSecondary },
  timerValue: { color: COLORS.text, fontWeight: "600", fontVariant: ["tabular-nums"] },
  resendBtn: { minHeight: 44, justifyContent: "center" },
  linkText: { ...TYPE.footnote, fontWeight: "600", color: COLORS.primaryText },
  createRow: { alignItems: "center", justifyContent: "center", minHeight: 44, marginTop: 24, marginBottom: 24 },
  createText: { ...TYPE.subhead, color: COLORS.textSecondary },
});
