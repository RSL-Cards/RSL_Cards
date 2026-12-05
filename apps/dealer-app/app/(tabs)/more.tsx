import { SafeAreaView } from "react-native-safe-area-context";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Alert,
  Image,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Pressable,
} from "react-native";
import { useState, useCallback } from "react";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as WebBrowser from "expo-web-browser";
import { makeRedirectUri } from "expo-auth-session";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { userService } from "../../src/services/userService";
import { Ionicons } from "@expo/vector-icons";
import { useLogout } from "../../src/hooks/useAuth";
import { useAuthStore } from "../../src/stores/authStore";
import {
  usePaymentMethods,
  paymentMethodIcon,
  useFetchOnFocus,
  useUploadAvatar,
  useProfile,
  useDeleteAccount,
} from "../../src/hooks/useProfile";
import Constants from "expo-constants";
import { COLORS, SPACING, RADIUS, TYPE, ICON_SIZE } from "../../src/constants/theme";
import { CustomAlertModal } from "../../src/components/ui/CustomAlertModal";
import { Tappable } from "../../src/components/ui/Tappable";
import { Button } from "../../src/components/ui/Button";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { SectionLabel } from "../../src/components/ui/SectionLabel";
import Toast from "react-native-toast-message";

const EBAY_AUTH_URL = process.env.EXPO_PUBLIC_EBAY_AUTH_URL || 'https://auth.ebay.com/oauth2/authorize';
const EBAY_CLIENT_ID = process.env.EXPO_PUBLIC_EBAY_CLIENT_ID;
const EBAY_RU_NAME = process.env.EXPO_PUBLIC_EBAY_RU_NAME;

/** 15% tint of a token color, for small status and icon backgrounds. */
const tint = (color: string) => `${color}26`;

/** eBay's own red, used only for its logo mark (third-party brand color). */
const EBAY_RED = "#E53238";

function SettingsRow({
  icon,
  label,
  value,
  trailing,
  onPress,
  isLast,
  destructive,
}: {
  icon: string;
  label: string;
  value?: string;
  trailing?: React.ReactNode;
  onPress?: () => void;
  isLast?: boolean;
  destructive?: boolean;
}) {
  const isClickable = !!onPress;
  const content = (
    <>
      <Ionicons
        name={icon as keyof typeof Ionicons.glyphMap}
        size={ICON_SIZE.md}
        color={destructive ? COLORS.dangerText : COLORS.textSecondary}
        style={styles.rowIcon}
      />
      <Text style={[styles.rowLabel, destructive && { color: COLORS.dangerText }]} numberOfLines={1}>
        {label}
      </Text>
      {!!value && (
        <Text style={styles.rowValue} numberOfLines={1}>
          {value}
        </Text>
      )}
      {trailing}
      {isClickable && !destructive && (
        <Ionicons name="chevron-forward" size={ICON_SIZE.sm} color={COLORS.textMuted} style={{ marginLeft: 4 }} />
      )}
    </>
  );

  if (!isClickable) {
    return <View style={[styles.row, !isLast && styles.rowBorder]}>{content}</View>;
  }

  return (
    <Tappable
      style={[styles.row, !isLast && styles.rowBorder]}
      onPress={onPress}
      pressScale={0.98}
      hitSlop={0}
      accessibilityLabel={value ? `${label}, ${value}` : label}
    >
      {content}
    </Tappable>
  );
}

/** Small connection status: green dot + "Connected", or a neutral "Connect". */
function StatusPill({ connected }: { connected: boolean }) {
  return (
    <View
      style={[
        styles.pill,
        connected
          ? { backgroundColor: tint(COLORS.success), borderColor: tint(COLORS.success) }
          : { backgroundColor: COLORS.surfaceRaised, borderColor: COLORS.border },
      ]}
    >
      {connected && <View style={styles.pillDot} />}
      <Text style={[styles.pillText, { color: connected ? COLORS.success : COLORS.textSecondary }]}>
        {connected ? "Connected" : "Connect"}
      </Text>
    </View>
  );
}

function SectionCard({ children }: { children: React.ReactNode }) {
  return <View style={styles.sectionCard}>{children}</View>;
}

function MoreScreen() {
  const router = useRouter();
  const { mutate: logout } = useLogout();
  const user = useAuthStore((s) => s.user);
  const { mutate: uploadAvatar, isPending: isUploadingAvatar } =
    useUploadAvatar();
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [showEbayModal, setShowEbayModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showDisconnectEbayModal, setShowDisconnectEbayModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const { mutate: deleteAccount, isPending: isDeletingAccount } = useDeleteAccount();

  const handleDeleteAccount = () => {
    setShowDeleteModal(false);
    deleteAccount();
  };

  const queryClient = useQueryClient();

  const { data: connectedPlatforms = [] } = useQuery({
    queryKey: ['connected-platforms'],
    queryFn: userService.getConnectedPlatforms,
  });

  const disconnectMutation = useMutation({
    mutationFn: (platform: string) => userService.disconnectPlatform(platform),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connected-platforms'] });
    },
  });

  const handleEbayConnect = async () => {
    if (!EBAY_CLIENT_ID || !EBAY_RU_NAME) {
      Alert.alert('Config Missing', 'eBay Client ID or RU Name not configured.');
      return;
    }

    const returnUrl = makeRedirectUri({ path: 'oauth/ebay' });
    const userId = user?.id || 'current-user';
    const stateStr = `${userId}___${returnUrl}`;
    
    const authUrl = `${EBAY_AUTH_URL}?client_id=${EBAY_CLIENT_ID}&response_type=code&redirect_uri=${EBAY_RU_NAME}&scope=${encodeURIComponent('https://api.ebay.com/oauth/api_scope/sell.inventory https://api.ebay.com/oauth/api_scope/sell.account')}&state=${encodeURIComponent(stateStr)}`;
    
    try {
      const result = await WebBrowser.openAuthSessionAsync(authUrl, returnUrl);
      
      if (result.type === 'success' && result.url.includes('status=success')) {
        queryClient.invalidateQueries({ queryKey: ['connected-platforms'] });
        Alert.alert('Success', 'eBay connected and active listings synced successfully!');
      } else if (result.type === 'success' && result.url.includes('status=error')) {
        const url = new URL(result.url);
        const msg = url.searchParams.get('message') || 'Unknown error';
        Alert.alert('Error', msg);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to open eBay login.');
    }
  };

  const handlePickAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission needed",
        "Allow photo library access to change your avatar.",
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
        onError: (e: any) => {
          setLocalUri(null);
          Alert.alert("Upload failed", e?.message ?? String(e));
        },
      });
    }
  };

  const hasFocused = useFetchOnFocus();

  const { data: profile } = useProfile(hasFocused);
  const { data: paymentMethods } = usePaymentMethods(hasFocused);
  
  const initials = (profile?.displayName ?? user?.displayName ?? user?.email ?? "U")
    .split(" ")
    .map((w: string) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  }, [queryClient]);

  const avatarUri = localUri ?? profile?.photoUrl ?? user?.photoUrl;
  const appVersion = Constants.expoConfig?.version ?? "1.0.0";

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primaryText}
            colors={[COLORS.primary]}
          />
        }
      >
        <ScreenHeader title="More" size="large" leading="none" />

        <View style={styles.body}>
          {/* Profile card */}
          <View style={styles.profileCard}>
            <Tappable
              onPress={handlePickAvatar}
              pressScale={0.94}
              accessibilityLabel="Change profile photo"
              style={styles.profileAvatar}
            >
              {avatarUri ? (
                <Image
                  source={{ uri: avatarUri as string }}
                  style={[StyleSheet.absoluteFill, { borderRadius: 28 }]}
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
            </Tappable>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={styles.profileName} numberOfLines={1}>
                  {profile?.displayName ?? user?.displayName ?? user?.email}
                </Text>
                {!!user?.role && (
                  <View style={styles.roleBadge}>
                    <Text style={styles.roleBadgeText}>{user.role.toUpperCase()}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.profileEmail} numberOfLines={1}>
                {user?.email}
              </Text>
            </View>
            <Tappable onPress={() => router.push("/settings")} accessibilityLabel="Edit profile" style={styles.editBtn}>
              <Text style={styles.editText}>Edit</Text>
            </Tappable>
          </View>

          {/* Marketplaces */}
          <SectionLabel>Marketplaces</SectionLabel>
          <SectionCard>
            {(() => {
              const ebayConnection = connectedPlatforms.find((c: any) => c.platform === 'ebay');
              const isEbayConnected = !!ebayConnection && ebayConnection.isActive;
              return (
                <SettingsRow
                  icon="cart-outline"
                  label="eBay"
                  trailing={<StatusPill connected={isEbayConnected} />}
                  onPress={() => {
                    if (isEbayConnected) {
                      setShowDisconnectEbayModal(true);
                    } else {
                      setShowEbayModal(true);
                    }
                  }}
                  isLast
                />
              );
            })()}
          </SectionCard>

          {/* Payments */}
          {paymentMethods && paymentMethods.length > 0 && (
            <>
              <SectionLabel>Payment methods</SectionLabel>
              <SectionCard>
                {paymentMethods.map((pm, i) => (
                  <SettingsRow
                    key={pm.id}
                    icon={paymentMethodIcon(pm.type)}
                    label={pm.type.charAt(0).toUpperCase() + pm.type.slice(1)}
                    value={pm.handle}
                    isLast={i === paymentMethods.length - 1}
                  />
                ))}
              </SectionCard>
            </>
          )}

          {/* App */}
          <SectionLabel>Settings and support</SectionLabel>
          <SectionCard>
            <SettingsRow
              icon="person-circle-outline"
              label="Account and profile"
              onPress={() => router.push("/settings")}
            />
            <SettingsRow
              icon="notifications-outline"
              label="Notifications"
              onPress={() => router.push("/notifications/preferences")}
            />
            <SettingsRow
              icon="help-circle-outline"
              label="Help and support"
              onPress={() => router.push("/about")}
            />
            <SettingsRow
              icon="document-text-outline"
              label="Privacy and terms"
              onPress={() => router.push("/about")}
            />
            <SettingsRow
              icon="information-circle-outline"
              label="Version"
              value={appVersion}
              isLast
            />
          </SectionCard>

          {/* Sign out */}
          <Button
            label="Sign out"
            variant="secondary"
            icon="log-out-outline"
            onPress={handleLogout}
            style={{ marginTop: SPACING.lg }}
          />

          {/* Delete account */}
          <View style={[styles.sectionCard, { marginTop: 12 }]}>
            <SettingsRow
              icon="trash-outline"
              label="Delete account"
              onPress={() => setShowDeleteModal(true)}
              destructive
              isLast
            />
          </View>
        </View>
      </ScrollView>

      {/* eBay Connection Features Modal */}
      <Modal
        visible={showEbayModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEbayModal(false)}
      >
        <Pressable style={modalStyles.overlay} onPress={() => setShowEbayModal(false)}>
          <Pressable style={modalStyles.content}>
            <View style={modalStyles.header}>
              <View style={modalStyles.logoBadge}>
                <Ionicons name="cart" size={ICON_SIZE.md} color={EBAY_RED} />
              </View>
              <Text style={modalStyles.title}>eBay connection</Text>
            </View>

            <Text style={modalStyles.subtitle}>
              Connect eBay to see recent sold and active prices while you value a deal.
            </Text>

            <Text style={modalStyles.overline}>Available features</Text>
            <View style={modalStyles.featureList}>
              <View style={modalStyles.featureRow}>
                <View style={modalStyles.featureIcon}>
                  <Ionicons name="stats-chart-outline" size={ICON_SIZE.md} color={COLORS.primaryText} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={modalStyles.featureTitle}>Live prices</Text>
                  <Text style={modalStyles.featureDesc}>Pulls eBay sold and active listings to help price your deals.</Text>
                </View>
              </View>

              <View style={modalStyles.featureRow}>
                <View style={modalStyles.featureIcon}>
                  <Ionicons name="lock-closed-outline" size={ICON_SIZE.md} color={COLORS.primaryText} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={modalStyles.featureTitle}>Secure sign-in</Text>
                  <Text style={modalStyles.featureDesc}>You sign in on eBay's own page, so your eBay password stays with eBay.</Text>
                </View>
              </View>
            </View>

            <Button label="Got it" variant="primary" onPress={() => setShowEbayModal(false)} />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Sign Out Custom Alert Modal */}
      <CustomAlertModal
        visible={showLogoutModal}
        title="Sign out?"
        message="You can sign back in any time with the same account."
        confirmText="Sign out"
        cancelText="Cancel"
        iconName="log-out-outline"
        variant="danger"
        onConfirm={() => {
          setShowLogoutModal(false);
          logout();
        }}
        onCancel={() => setShowLogoutModal(false)}
      />

      {/* Disconnect eBay Custom Alert Modal */}
      <CustomAlertModal
        visible={showDisconnectEbayModal}
        title="Disconnect eBay?"
        message="RSL Cards will stop pulling eBay prices until you connect again."
        confirmText="Disconnect"
        cancelText="Cancel"
        iconName="link-outline"
        variant="danger"
        onConfirm={() => {
          setShowDisconnectEbayModal(false);
          disconnectMutation.mutate('ebay');
        }}
        onCancel={() => setShowDisconnectEbayModal(false)}
      />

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

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  content: {
    width: "100%",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { ...TYPE.title3, color: COLORS.text },
  subtitle: { ...TYPE.subhead, color: COLORS.textSecondary, marginBottom: 20 },
  overline: { ...TYPE.overline, color: COLORS.textMuted, marginBottom: 12 },
  featureList: {
    gap: 16,
    marginBottom: 24,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: tint(COLORS.primary),
    alignItems: "center",
    justifyContent: "center",
  },
  featureTitle: { ...TYPE.subhead, fontWeight: "600", color: COLORS.text },
  featureDesc: { ...TYPE.footnote, color: COLORS.textSecondary, marginTop: 2 },
});

export default MoreScreen;

const styles = StyleSheet.create({
  // Leaves room for the floating "Ask RSL" button above the tab bar.
  scrollContent: { paddingBottom: 140 },
  body: { paddingHorizontal: 20 },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginTop: 4,
  },
  profileAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.surfaceRaised,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarText: { ...TYPE.title3, color: COLORS.text },
  avatarBusy: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  profileName: { ...TYPE.headline, color: COLORS.text, flexShrink: 1 },
  profileEmail: { ...TYPE.footnote, color: COLORS.textMuted, marginTop: 2 },
  roleBadge: {
    backgroundColor: COLORS.surfaceRaised,
    borderRadius: RADIUS.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  roleBadgeText: { ...TYPE.caption, fontWeight: "600", letterSpacing: 0.4, color: COLORS.textSecondary },
  editBtn: { minWidth: 44, height: 44, alignItems: "center", justifyContent: "center" },
  editText: { ...TYPE.callout, fontWeight: "600", color: COLORS.primaryText },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 52,
    paddingHorizontal: SPACING.md,
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  rowIcon: { marginRight: 12, width: 24, textAlign: "center" },
  rowLabel: { ...TYPE.body, color: COLORS.text, flex: 1 },
  rowValue: { ...TYPE.subhead, color: COLORS.textMuted, marginLeft: 8, flexShrink: 1, textAlign: "right" },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    height: 26,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  pillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.success },
  pillText: { ...TYPE.caption, fontWeight: "600" },
});
