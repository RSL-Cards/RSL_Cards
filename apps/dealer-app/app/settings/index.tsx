import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Image,
  Alert,
  RefreshControl,
} from "react-native";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import {
  useProfile,
  useUpdateProfile,
  useUploadAvatar,
  useDeleteAccount,
} from "../../src/hooks/useProfile";
import { useAuthStore } from "../../src/stores/authStore";
import Toast from "react-native-toast-message";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SPACING, RADIUS, TYPE, ICON_SIZE } from "../../src/constants/theme";
import RSLLoader from "../../src/components/RSLLoader";
import { CustomAlertModal } from "../../src/components/ui/CustomAlertModal";
import { Tappable } from "../../src/components/ui/Tappable";
import { Button } from "../../src/components/ui/Button";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { SectionLabel } from "../../src/components/ui/SectionLabel";

const SPORTS = [
  "Football",
  "Baseball",
  "Basketball",
  "Hockey",
  "Soccer",
  "MMA",
];
const PAYMENT_TYPES = [
  { key: "venmo", icon: "wallet-outline", color: "#008CFF", label: "Venmo", placeholder: "@handle" },
  { key: "cashapp", icon: "logo-usd", color: "#00D632", label: "Cash App", placeholder: "$cashtag" },
  { key: "zelle", icon: "card-outline", color: "#6C1CD1", label: "Zelle", placeholder: "Phone or email" },
  { key: "paypal", icon: "logo-paypal", color: "#003087", label: "PayPal", placeholder: "Email" },
] as const;

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const { data: profile, isLoading, refetch, isRefetching } = useProfile();
  const { mutate: updateProfile, isPending } = useUpdateProfile();
  const { mutate: uploadAvatar, isPending: isUploadingAvatar } =
    useUploadAvatar();
  const { mutate: deleteAccount, isPending: isDeletingAccount } =
    useDeleteAccount();
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const handleDeleteAccount = () => {
    setShowDeleteModal(false);
    deleteAccount();
  };

  const handlePickAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission needed",
        "Allow photo library access to change your profile picture.",
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"] as any,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      const uri = result.assets[0].uri;
      setLocalUri(uri);
      uploadAvatar(uri, {
        onSuccess: () =>
          Toast.show({ type: "success", text1: "Profile picture updated" }),
        onError: () => {
          setLocalUri(null);
          Toast.show({
            type: "error",
            text1: "Upload failed",
            text2: "Please try again",
          });
        },
      });
    }
  };

  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [phone, setPhone] = useState("");
  const [selectedSports, setSelectedSports] = useState<string[]>([]);
  const [pmHandles, setPmHandles] = useState<Record<string, string>>({
    venmo: "",
    cashapp: "",
    zelle: "",
    paypal: "",
  });

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName ?? "");
    setBio(profile.bio ?? "");
    setPhone(profile.phone ?? "");
    const sports = (profile.sports ?? []).map(
      (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(),
    );
    setSelectedSports(sports);
    const handles: Record<string, string> = {
      venmo: "",
      cashapp: "",
      zelle: "",
      paypal: "",
    };
    for (const pm of profile.paymentMethods ?? []) {
      handles[pm.type] = pm.handle;
    }
    setPmHandles(handles);
  }, [profile]);

  const toggleSport = (sport: string) => {
    setSelectedSports((prev) =>
      prev.includes(sport) ? prev.filter((s) => s !== sport) : [...prev, sport],
    );
  };

  const handleSave = () => {
    const paymentMethods = PAYMENT_TYPES.filter((pt) =>
      pmHandles[pt.key]?.trim(),
    ).map((pt) => ({ type: pt.key, handle: pmHandles[pt.key].trim() }));

    updateProfile(
      {
        displayName: displayName.trim() || undefined,
        bio: bio.trim() || undefined,
        phone: phone.trim() || undefined,
        sports: selectedSports.map((s) => s.toLowerCase()),
        paymentMethods,
      },
      {
        onSuccess: () =>
          Toast.show({ type: "success", text1: "Profile updated" }),
        onError: () =>
          Toast.show({
            type: "error",
            text1: "Failed to save",
            text2: "Please try again",
          }),
      },
    );
  };

  const initials = (
    profile?.displayName ??
    user?.displayName ??
    user?.email ??
    "U"
  )
    .split(" ")
    .map((w: string) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const roleLabel = (user?.role ?? "dealer").replace(/_/g, " ");
  const avatarUri = localUri ?? user?.photoUrl;

  if (isLoading) {
    return (
      <SafeAreaView
        style={[
          styles.container,
          { justifyContent: "center", alignItems: "center" },
        ]}
      >
        <RSLLoader size={40} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScreenHeader title="Settings" leading="back" />

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={COLORS.primaryText}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* Photo and name */}
        <View style={styles.avatarRow}>
          <Tappable
            onPress={handlePickAvatar}
            pressScale={0.94}
            accessibilityLabel="Change profile photo"
            style={styles.avatarWrap}
          >
            <View style={styles.avatar}>
              {avatarUri ? (
                <Image
                  source={{ uri: avatarUri as string }}
                  style={[StyleSheet.absoluteFill, { borderRadius: 32 }]}
                  resizeMode="cover"
                />
              ) : (
                <Text style={styles.avatarText}>{initials}</Text>
              )}
              {isUploadingAvatar && (
                <View style={styles.avatarBusy}>
                  <ActivityIndicator color={COLORS.white} size="small" />
                </View>
              )}
            </View>
            {!isUploadingAvatar && (
              <View style={styles.cameraIcon}>
                <Ionicons name="camera-outline" size={ICON_SIZE.sm} color={COLORS.text} />
              </View>
            )}
          </Tappable>
          <View style={{ flex: 1, marginLeft: SPACING.md }}>
            <Text style={styles.profileName} numberOfLines={1}>
              {profile?.displayName ?? user?.email}
            </Text>
            <Text style={styles.profileMeta}>
              {roleLabel.charAt(0).toUpperCase() + roleLabel.slice(1).toLowerCase()} account
            </Text>
            <Text style={styles.profileHint}>Tap the photo to change it</Text>
          </View>
        </View>

        {/* Profile */}
        <SectionLabel>Profile</SectionLabel>
        <Text style={styles.fieldLabel}>Display name</Text>
        <TextInput
          style={styles.fieldInput}
          value={displayName}
          onChangeText={setDisplayName}
          placeholderTextColor={COLORS.textMuted}
          placeholder="Your name"
        />

        <Text style={[styles.fieldLabel, styles.fieldGap]}>Email</Text>
        <View>
          <TextInput
            style={[styles.fieldInput, styles.fieldReadOnly]}
            value={user?.email ?? ""}
            editable={false}
          />
          <Ionicons
            name="lock-closed-outline"
            size={ICON_SIZE.sm}
            color={COLORS.textMuted}
            style={styles.fieldLock}
          />
        </View>

        <Text style={[styles.fieldLabel, styles.fieldGap]}>Phone (optional)</Text>
        <TextInput
          style={[styles.fieldInput, TYPE.tabular]}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="(555) 123-4567"
          placeholderTextColor={COLORS.textMuted}
        />

        <Text style={[styles.fieldLabel, styles.fieldGap]}>Bio</Text>
        <TextInput
          style={[styles.fieldInput, styles.fieldMultiline]}
          value={bio}
          onChangeText={setBio}
          multiline
          placeholder="Tell buyers about yourself"
          placeholderTextColor={COLORS.textMuted}
        />

        {/* Sports */}
        <SectionLabel>Sports you deal in</SectionLabel>
        <View style={styles.chipsGrid}>
          {SPORTS.map((sport) => {
            const isSelected = selectedSports.includes(sport);
            return (
              <Tappable
                key={sport}
                style={[styles.sportChip, isSelected && styles.sportChipSelected]}
                onPress={() => toggleSport(sport)}
                pressScale={0.94}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={sport}
              >
                {isSelected && (
                  <Ionicons name="checkmark" size={ICON_SIZE.sm} color={COLORS.white} style={{ marginRight: 4 }} />
                )}
                <Text style={[styles.sportChipText, isSelected && styles.sportChipTextSelected]}>
                  {sport}
                </Text>
              </Tappable>
            );
          })}
        </View>

        {/* Payment methods */}
        <SectionLabel>Payment handles</SectionLabel>
        <View style={styles.card}>
          {PAYMENT_TYPES.map((pm, i) => (
            <View
              key={pm.key}
              style={[
                styles.paymentRow,
                i < PAYMENT_TYPES.length - 1 && styles.rowBorder,
              ]}
            >
              <View style={[styles.paymentBadge, { backgroundColor: pm.color }]}>
                <Ionicons name={pm.icon as any} size={ICON_SIZE.sm} color={COLORS.white} />
              </View>
              <Text style={styles.paymentLabel}>{pm.label}</Text>
              <TextInput
                style={styles.paymentInput}
                value={pmHandles[pm.key]}
                onChangeText={(v) =>
                  setPmHandles((prev) => ({ ...prev, [pm.key]: v }))
                }
                placeholder={pm.placeholder}
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                accessibilityLabel={`${pm.label} handle`}
              />
            </View>
          ))}
        </View>

        {/* Delete account */}
        <SectionLabel>Account</SectionLabel>
        <View style={[styles.card, { padding: SPACING.md }]}>
          <Text style={styles.dangerTitle}>Delete account</Text>
          <Text style={styles.dangerText}>
            Permanently removes your profile, inventory, sales and price history. This can't be undone.
          </Text>
          <Button
            label="Delete account"
            variant="destructive"
            icon="trash-outline"
            onPress={() => setShowDeleteModal(true)}
          />
        </View>
      </ScrollView>

      {/* Save button */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
        <Button label="Save changes" variant="primary" onPress={handleSave} loading={isPending} />
      </View>

      {/* Delete Account Custom Alert Modal */}
      <CustomAlertModal
        visible={showDeleteModal}
        title="Delete account?"
        message="This permanently erases your inventory, transactions, show logs and settings. It can't be undone."
        confirmText={isDeletingAccount ? "Deleting..." : "Delete forever"}
        cancelText="Cancel"
        iconName="trash-outline"
        variant="danger"
        onConfirm={handleDeleteAccount}
        onCancel={() => !isDeletingAccount && setShowDeleteModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { paddingHorizontal: 20, paddingTop: SPACING.sm, paddingBottom: SPACING.xl },
  avatarRow: { flexDirection: "row", alignItems: "center" },
  avatarWrap: { position: "relative" },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarBusy: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  cameraIcon: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 2,
    borderColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { ...TYPE.title2, color: COLORS.text },
  profileName: { ...TYPE.headline, color: COLORS.text },
  profileMeta: { ...TYPE.footnote, color: COLORS.textSecondary, marginTop: 2 },
  profileHint: { ...TYPE.caption, color: COLORS.textMuted, marginTop: 4 },
  fieldLabel: { ...TYPE.footnote, fontWeight: "600", color: COLORS.textSecondary, marginBottom: 6 },
  fieldGap: { marginTop: SPACING.md },
  fieldInput: {
    height: 48,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...TYPE.body,
  },
  fieldReadOnly: { color: COLORS.textMuted, paddingRight: 40 },
  fieldLock: { position: "absolute", right: 14, top: 16 },
  fieldMultiline: { height: 96, paddingTop: 12, paddingBottom: 12, textAlignVertical: "top" },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  chipsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  sportChip: {
    flexDirection: "row",
    alignItems: "center",
    height: 36,
    paddingHorizontal: 14,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sportChipSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  sportChipText: { ...TYPE.subhead, fontWeight: "500", color: COLORS.textSecondary },
  sportChipTextSelected: { color: COLORS.white, fontWeight: "600" },
  paymentRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 56,
    paddingLeft: SPACING.md,
    paddingRight: 4,
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  paymentBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  paymentLabel: { ...TYPE.callout, fontWeight: "500", color: COLORS.text, width: 76 },
  paymentInput: {
    flex: 1,
    height: 48,
    paddingHorizontal: 12,
    color: COLORS.text,
    textAlign: "right",
    ...TYPE.callout,
  },
  dangerTitle: { ...TYPE.headline, color: COLORS.text },
  dangerText: { ...TYPE.footnote, color: COLORS.textSecondary, marginTop: 4, marginBottom: SPACING.md },
  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
});
