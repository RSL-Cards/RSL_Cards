import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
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
} from "react-native";
import { useRouter } from "expo-router";
import { useForgotPassword, useResetPassword } from "../../src/hooks/useAuth";
import { Ionicons } from "@expo/vector-icons";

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

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const { mutate: sendOtp, isPending: isSendingOtp, error: sendError } = useForgotPassword();
  const { mutate: resetPassword, isPending: isResetting, error: resetError } = useResetPassword();

  const handleSendOtp = () => {
    if (!email) return;
    sendOtp(
      { email: email.trim().toLowerCase() },
      {
        onSuccess: () => {
          setStep("otp");
        },
      }
    );
  };

  const handleResetPassword = () => {
    if (!otp || !newPassword || !confirmPassword) return;
    if (newPassword !== confirmPassword) return;
    if (newPassword.length < 8) return;

    resetPassword(
      {
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
        newPassword,
      },
      {
        onSuccess: () => {
          router.replace("/(auth)/login");
        },
      }
    );
  };

  const isPending = isSendingOtp || isResetting;
  const errorMsg = sendError || resetError
    ? ((sendError as any)?.response?.data?.message || (resetError as any)?.response?.data?.message || "Something went wrong")
    : null;

  const actionDisabled =
    step === "email"
      ? !email
      : !otp || !newPassword || !confirmPassword || newPassword !== confirmPassword || newPassword.length < 8;

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.topBar}>
          <IconButton icon="chevron-back" label="Back" onPress={() => router.back()} />
        </View>

        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.content}>
            <Text style={styles.title} accessibilityRole="header">
              {step === "email" ? "Forgot Password" : "Check Your Email"}
            </Text>
            <Text style={styles.subtitle}>
              {step === "email"
                ? "Enter your email and we'll send you a code to reset your password."
                : `We sent a 6-digit code to ${email}`}
            </Text>

            <View style={styles.form}>
              {step === "email" ? (
                <Field
                  label="Email address"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  editable={!isPending}
                />
              ) : (
                <>
                  <Field
                    label="6-digit code"
                    value={otp}
                    onChangeText={setOtp}
                    placeholder="000000"
                    keyboardType="number-pad"
                    maxLength={6}
                    textContentType="oneTimeCode"
                    editable={!isPending}
                    inputStyle={styles.codeInput}
                  />

                  <View style={{ height: 20 }} />

                  <Field
                    label="New password"
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    editable={!isPending}
                    revealed={showPw}
                    onToggleReveal={() => setShowPw(!showPw)}
                  />

                  <View style={{ height: 20 }} />

                  <Field
                    label="Confirm password"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="Type it again"
                    autoComplete="new-password"
                    editable={!isPending}
                    revealed={showConfirmPw}
                    onToggleReveal={() => setShowConfirmPw(!showConfirmPw)}
                  />

                  {newPassword && confirmPassword && newPassword !== confirmPassword ? (
                    <Text style={styles.hintText}>Passwords do not match</Text>
                  ) : null}
                  {newPassword && newPassword.length < 8 ? (
                    <Text style={styles.hintText}>Password must be at least 8 characters</Text>
                  ) : null}
                </>
              )}

              {errorMsg ? (
                <View style={styles.errorRow} accessibilityLiveRegion="polite">
                  <Ionicons name="alert-circle" size={ICON_SIZE.sm} color={COLORS.dangerText} />
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : null}

              <Button
                label={step === "email" ? "Send code" : "Reset Password"}
                variant="primary"
                onPress={step === "email" ? handleSendOtp : handleResetPassword}
                disabled={actionDisabled}
                loading={isPending}
                style={{ marginTop: 24 }}
              />

              {step === "otp" && (
                <Tappable
                  style={styles.secondaryLink}
                  onPress={() => setStep("email")}
                  disabled={isPending}
                >
                  <Text style={styles.linkText}>Use a different email</Text>
                </Tappable>
              )}
            </View>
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
  form: { marginTop: 32 },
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
  hintText: {
    ...TYPE.footnote,
    color: COLORS.dangerText,
    marginTop: 8,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 16,
  },
  errorText: {
    ...TYPE.footnote,
    color: COLORS.dangerText,
    flex: 1,
  },
  secondaryLink: { alignSelf: "center", minHeight: 44, justifyContent: "center", marginTop: 12, paddingHorizontal: 12 },
  linkText: { ...TYPE.subhead, fontWeight: "600", color: COLORS.primaryText },
});
