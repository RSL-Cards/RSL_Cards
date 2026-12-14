import { SafeAreaView } from "react-native-safe-area-context";
import { useState, useRef, useEffect, useCallback } from "react";
import { View, Text, StyleSheet, Dimensions, Linking } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import * as ImageManipulator from "expo-image-manipulator";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import { MOCK_CARD_SEARCH_RESULTS } from "../../src/constants/mockData";
import { useDealTabStore } from "../../src/stores/dealTabStore";
import { useCardScan, useBarcodeScan } from "../../src/hooks/useCardScan";
import { useBatchUpload, useBatchScanMulti } from "../../src/hooks/useBatchScan";
import { ShowPill } from "../../src/components/ShowPill";
import RSLLoader from "../../src/components/RSLLoader";
import { AiConsentModal } from "../../src/components/AiConsentModal";
import { hasAiConsent } from "../../src/lib/aiConsent";

import { Button } from "../../src/components/ui/Button";
import { Tappable } from "../../src/components/ui/Tappable";
import { COLORS, ICON_SIZE, RADIUS, TYPE } from "../../src/constants/theme";
import { BuyStepHeader } from "./_layout";
const { width: SCREEN_WIDTH } = Dimensions.get("window");

// The preview box is card-shaped (2.5 x 3.5) and the guide frame sits 5% / 8% inside it.
// We crop to the guide plus a little slack so a card held slightly large keeps its borders,
// which matter for telling parallels apart.
const PREVIEW_ASPECT = 2.5 / 3.5;
const FRAME_CROP = { left: 0.02, top: 0.05, right: 0.98, bottom: 0.95 };
const UPLOAD_WIDTH = 1024;

// PSA slab labels carry the cert number as a 1D barcode or a psacard.com/cert/<n> QR code.
const SLAB_BARCODE_TYPES = ["qr", "code128", "code39", "code93", "codabar"] as const;
const SAME_BARCODE_COOLDOWN_MS = 10_000;

/** The cert number in a PSA slab barcode, or null for anything else (backend checks again). */
function psaCertFromBarcode(data: string): string | null {
  const value = (data || "").trim();
  const fromUrl = value.match(/psacard\.com\/cert\/(\d{7,10})(?!\d)/i);
  if (fromUrl) return fromUrl[1];
  return /^\d{7,10}$/.test(value) ? value : null;
}

/**
 * Where the guide frame falls in the captured photo. The preview fills its box with
 * aspect-fill, so the visible part of the photo is its centred crop at the box's ratio.
 * Returns null when the photo is landscape: some Android devices report the sensor's
 * unrotated size, and a wrong crop is worse than sending the whole photo.
 */
function frameCropRect(width: number, height: number) {
  if (!width || !height || width > height) return null;
  const visibleW = Math.min(width, height * PREVIEW_ASPECT);
  const visibleH = Math.min(height, width / PREVIEW_ASPECT);
  const offsetX = (width - visibleW) / 2;
  const offsetY = (height - visibleH) / 2;
  const originX = Math.round(offsetX + visibleW * FRAME_CROP.left);
  const originY = Math.round(offsetY + visibleH * FRAME_CROP.top);
  return {
    originX,
    originY,
    width: Math.min(width - originX, Math.round(visibleW * (FRAME_CROP.right - FRAME_CROP.left))),
    height: Math.min(height - originY, Math.round(visibleH * (FRAME_CROP.bottom - FRAME_CROP.top))),
  };
}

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

  // Slab barcodes scan on their own. The camera keeps running while comps is pushed on top,
  // so only react while this screen is focused, once per lookup, and not to the same slab
  // again right after a miss.
  const isFocused = useRef(false);
  const barcodeBusy = useRef(false);
  const lastBarcode = useRef<{ cert: string; at: number } | null>(null);
  useFocusEffect(
    useCallback(() => {
      isFocused.current = true;
      barcodeBusy.current = false;
      return () => {
        isFocused.current = false;
      };
    }, [])
  );

  const handleBarcodeScanned = ({ data }: BarcodeScanningResult) => {
    if (!isFocused.current || barcodeBusy.current || isScanning || showAiConsent) return;
    const cert = psaCertFromBarcode(data);
    if (!cert) return;
    const last = lastBarcode.current;
    if (last && last.cert === cert && Date.now() - last.at < SAME_BARCODE_COOLDOWN_MS) return;

    barcodeBusy.current = true;
    lastBarcode.current = { cert, at: Date.now() };
    // On success the hook opens comps; the lock is released when this screen is focused again.
    scanBarcode(cert, { onError: () => { barcodeBusy.current = false; } });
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
        const saveOptions = { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG, base64: true };
        // Single-card scans are cropped to the guide frame; multi-card scans keep the whole
        // photo because the cards can be anywhere in it.
        const crop = scanMode === "single" ? frameCropRect(photo.width, photo.height) : null;
        let manipResult: ImageManipulator.ImageResult | null = null;
        if (crop) {
          try {
            manipResult = await ImageManipulator.manipulateAsync(
              photo.uri,
              [{ crop }, ...(crop.width > UPLOAD_WIDTH ? [{ resize: { width: UPLOAD_WIDTH } }] : [])],
              saveOptions
            );
          } catch (cropError) {
            console.warn("Frame crop failed, sending full photo:", cropError);
          }
        }
        manipResult ??= await ImageManipulator.manipulateAsync(
          photo.uri,
          [{ resize: { width: UPLOAD_WIDTH } }],
          saveOptions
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

      <ShowPill style={{ marginTop: 16, marginBottom: 4 }} />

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
                barcodeScannerSettings={{ barcodeTypes: [...SLAB_BARCODE_TYPES] }}
                onBarcodeScanned={scanMode === "single" ? handleBarcodeScanned : undefined}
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
