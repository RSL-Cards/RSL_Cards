import { SafeAreaView } from "react-native-safe-area-context";
import { useState, useRef, useEffect } from "react";
import { View, Text, StyleSheet, Dimensions, Linking } from "react-native";
import { useRouter } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImageManipulator from "expo-image-manipulator";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import { MOCK_CARD_SEARCH_RESULTS } from "../../src/constants/mockData";
import { useDealTabStore } from "../../src/stores/dealTabStore";
import { useCardScan, useBarcodeScan } from "../../src/hooks/useCardScan";
import { useBatchUpload, useBatchScanMulti } from "../../src/hooks/useBatchScan";
import { ActiveLogIndicator } from "../../src/components/ActiveLogIndicator";
import RSLLoader from "../../src/components/RSLLoader";
import { AiConsentModal } from "../../src/components/AiConsentModal";
import { hasAiConsent } from "../../src/lib/aiConsent";

import { Button } from "../../src/components/ui/Button";
import { Tappable } from "../../src/components/ui/Tappable";
import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../../src/constants/theme";
import { BuyStepHeader } from "./_layout";
const { width: SCREEN_WIDTH } = Dimensions.get("window");

export default function BuyScanScreen() {
  const router = useRouter();
  const addTab = useDealTabStore((s) => s.addTab);
  const [scanMode, setScanMode] = useState<"single" | "multi">("single");

  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const { mutate: scanImage, isPending: isScanning } = useCardScan();
  const { mutate: scanBarcode, isPending: isScanningBarcode } =
    useBarcodeScan();

  const { mutate: batchScanMulti, isPending: isBatchScanning } = useBatchScanMulti();
  const { mutate: batchUpload, isPending: isUploading } = useBatchUpload();
  const [showAiConsent, setShowAiConsent] = useState(false);
  const pendingAiAction = useRef<null | (() => void)>(null);

  const withAiConsent = async (action: () => void) => {
    if (await hasAiConsent()) {
      action();
      return;
    }
    pendingAiAction.current = action;
    setShowAiConsent(true);
  };

  // Auto-request camera permission on mount so system dialog displays natively without pre-prompt gate
  useEffect(() => {
    if (!permission) {
      requestPermission();
    } else if (!permission.granted && permission.canAskAgain && permission.status === "undetermined") {
      requestPermission();
    }
  }, [permission, requestPermission]);

  const handleCapture = async () => {
    if (!cameraRef.current) return;

    try {
      const photo = await cameraRef.current.takePictureAsync({
        skipProcessing: true,
      });

      if (photo?.uri) {
        const manipResult = await ImageManipulator.manipulateAsync(
          photo.uri,
          [{ resize: { width: 1024 } }],
          { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG, base64: true }
        );

        if (manipResult.base64) {
          if (scanMode === "single") {
            await withAiConsent(() => scanImage(manipResult.base64!));
          } else {
            await withAiConsent(() => {
              batchScanMulti(manipResult.base64!);
              router.push("/(tabs)/");
            });
          }
        }
      }
    } catch (error) {
      console.error("Camera capture failed:", error);
    }
  };

  const handleFileUpload = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const fileUri = result.assets[0].uri;
        // In a real app, you might upload the file as multipart/form-data. 
        // For simplicity, if it's text/csv, we can read it directly:
        const fileString = await FileSystem.readAsStringAsync(fileUri);
        batchUpload(fileString);
        router.push("/(tabs)/");
      }
    } catch (err) {
      console.error("File upload error", err);
    }
  };

  const handleSimulateScan = () => {
    // Fallback for testing without camera
    const card = MOCK_CARD_SEARCH_RESULTS[0];
    addTab({ type: "buy", step: 2, cardData: card });
    router.push("/buy/comps");
  };

  const handleSelectCard = (card: (typeof MOCK_CARD_SEARCH_RESULTS)[0]) => {
    addTab({ type: "buy", step: 2, cardData: card });
    router.push("/buy/comps");
  };

  const isBusy = isScanning || isScanningBarcode;

  return (
    <SafeAreaView style={styles.container}>
      <BuyStepHeader title="Scan card" step={1} leading="close" onLeadingPress={() => router.back()} />

      <ActiveLogIndicator />

      {/* Camera scan, shown directly (no tabs) */}
      <View style={styles.scanContent}>
        {!permission?.granted ? (
          <View style={styles.permissionContainer}>
            <View style={styles.permissionIconCircle}>
              <Ionicons name="camera-outline" size={ICON_SIZE.xl} color={COLORS.primaryText} />
            </View>
            <Text style={styles.permissionTitle} accessibilityRole="header">
              Allow camera access
            </Text>
            <Text style={styles.permissionText}>
              The camera reads cards, slabs and barcodes so you can see what they sell for.
            </Text>
            {permission && !permission.granted && !permission.canAskAgain ? (
              <Button
                label="Open Settings"
                variant="buy"
                icon="settings-outline"
                onPress={() => Linking.openSettings()}
                style={styles.fullWidth}
              />
            ) : (
              <Button
                label="Continue"
                variant="buy"
                onPress={requestPermission}
                style={styles.fullWidth}
              />
            )}
            <Tappable
              style={styles.simulateBtn}
              onPress={handleSimulateScan}
              pressScale={0.97}
              accessibilityLabel="Continue with sample card"
            >
              <Text style={styles.simulateText}>Continue with sample card</Text>
            </Tappable>
          </View>
        ) : (
          <>
            <View style={styles.cameraWrapper}>
              {/* Full-screen camera feed */}
              <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing="back"
                mode="picture"
              />

              {/* Dark mask around the card frame */}
              <View style={styles.maskTop} />
              <View style={styles.maskBottom} />
              <View style={styles.maskLeft} />
              <View style={styles.maskRight} />

              {/* Card frame */}
              <View style={styles.cardFrame} pointerEvents="none">
                <View style={[styles.frameCorner, { top: -2, left: -2, borderTopWidth: 3, borderLeftWidth: 3 }]} />
                <View style={[styles.frameCorner, { top: -2, right: -2, borderTopWidth: 3, borderRightWidth: 3 }]} />
                <View style={[styles.frameCorner, { bottom: -2, left: -2, borderBottomWidth: 3, borderLeftWidth: 3 }]} />
                <View style={[styles.frameCorner, { bottom: -2, right: -2, borderBottomWidth: 3, borderRightWidth: 3 }]} />
              </View>

              {/* Hint label */}
              <View style={styles.hintBadge} pointerEvents="none">
                <Ionicons name="scan-outline" size={ICON_SIZE.sm} color={COLORS.text} />
                <Text style={styles.hintText}>Fit the card inside the frame</Text>
              </View>

              {(isScanning || isScanningBarcode || isBatchScanning) && (
                <View style={styles.scanningOverlay} accessibilityLiveRegion="polite">
                  <RSLLoader size={32} />
                  <Text style={styles.scanningText}>
                    Identifying card{scanMode === "multi" ? "s" : ""}…
                  </Text>
                </View>
              )}
            </View>

            <Button
              label="Capture card"
              variant="buy"
              icon="camera-outline"
              onPress={handleCapture}
              loading={isBusy}
              style={styles.fullWidth}
            />
          </>
        )}
      </View>
      <AiConsentModal
        visible={showAiConsent}
        title="AI Card Scanner"
        onDeclined={() => {
          setShowAiConsent(false);
          pendingAiAction.current = null;
        }}
        onAccepted={() => {
          setShowAiConsent(false);
          const action = pendingAiAction.current;
          pendingAiAction.current = null;
          action?.();
        }}
      />
    </SafeAreaView>
  );
}

const SCRIM = "rgba(0,0,0,0.55)";

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  fullWidth: { alignSelf: "stretch" },
  scanContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
    alignItems: "center",
  },
  cameraWrapper: {
    width: SCREEN_WIDTH - 40,
    height: (SCREEN_WIDTH - 40) * (3.5 / 2.5),
    alignSelf: "center",
    marginBottom: 16,
    position: "relative",
    overflow: "hidden",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
  },
  maskTop: { position: "absolute", top: 0, left: 0, right: 0, height: "8%", backgroundColor: SCRIM },
  maskBottom: { position: "absolute", bottom: 0, left: 0, right: 0, height: "8%", backgroundColor: SCRIM },
  maskLeft: { position: "absolute", top: "8%", bottom: "8%", left: 0, width: "5%", backgroundColor: SCRIM },
  maskRight: { position: "absolute", top: "8%", bottom: "8%", right: 0, width: "5%", backgroundColor: SCRIM },
  cardFrame: {
    position: "absolute",
    top: "8%",
    left: "5%",
    right: "5%",
    bottom: "8%",
    borderRadius: RADIUS.xs,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  frameCorner: {
    position: "absolute",
    width: 28,
    height: 28,
    borderColor: COLORS.primaryText,
    borderRadius: 3,
  },
  hintBadge: {
    position: "absolute",
    bottom: "10%",
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: RADIUS.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  hintText: { ...TYPE.caption, color: COLORS.text },
  permissionContainer: {
    flex: 1,
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  permissionIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  permissionTitle: {
    ...TYPE.title2,
    color: COLORS.text,
    marginBottom: 8,
    textAlign: "center",
  },
  permissionText: {
    ...TYPE.subhead,
    color: COLORS.textSecondary,
    textAlign: "center",
    marginBottom: 28,
    maxWidth: 320,
  },
  scanningOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.72)",
    alignItems: "center",
    justifyContent: "center",
  },
  scanningText: {
    ...TYPE.headline,
    color: COLORS.text,
    marginTop: 16,
  },
  simulateBtn: {
    marginTop: 8,
    minHeight: 44,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  simulateText: {
    ...TYPE.subhead,
    fontWeight: "500",
    color: COLORS.textSecondary,
  },
});
