import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions, type CameraType, type FlashMode } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { CoalFlowPalette } from '../theme';

const ZOOM_STEPS: Array<{ label: string; value: number }> = [
  { label: '1×', value: 0 },
  { label: '1.5×', value: 0.18 },
  { label: '2×', value: 0.35 },
  { label: '3×', value: 0.6 },
];

export function CameraModal({
  visible,
  theme,
  onClose,
  onCapture,
}: {
  visible: boolean;
  theme: CoalFlowPalette;
  onClose: () => void;
  onCapture: (uri: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const topInset =
    Platform.OS === 'android'
      ? Math.max(insets.top, RNStatusBar.currentHeight ?? 0, 24)
      : insets.top;
  const bottomInset = Math.max(insets.bottom, 16);

  const cameraRef = useRef<CameraView | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [flash, setFlash] = useState<FlashMode>('off');
  const [zoom, setZoom] = useState(0);
  const [capturing, setCapturing] = useState(false);
  const [previewUri, setPreviewUri] = useState<string | null>(null);

  function cycleFlash() {
    setFlash((prev) => (prev === 'off' ? 'on' : prev === 'on' ? 'auto' : 'off'));
  }

  function flipCamera() {
    setFacing((prev) => (prev === 'back' ? 'front' : 'back'));
    setZoom(0);
  }

  function adjustZoom(delta: number) {
    setZoom((prev) => Math.max(0, Math.min(0.85, Number((prev + delta).toFixed(2)))));
  }

  async function takePhoto() {
    if (!cameraRef.current || capturing) return;
    setCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.72,
        skipProcessing: false,
      });
      if (photo?.uri) {
        setPreviewUri(photo.uri);
      }
    } finally {
      setCapturing(false);
    }
  }

  function handleConfirm() {
    if (!previewUri) return;
    const uri = previewUri;
    setPreviewUri(null);
    onCapture(uri);
    onClose();
  }

  function handleClose() {
    setPreviewUri(null);
    onClose();
  }

  const flashIcon =
    flash === 'on' ? 'flash' : flash === 'auto' ? 'flash-outline' : 'flash-off-outline';
  const flashLabel = flash === 'on' ? 'ON' : flash === 'auto' ? 'AUTO' : 'OFF';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View style={styles.container}>
        {!permission ? (
          <View style={styles.permissionWrap}>
            <ActivityIndicator size="large" color={theme.primary} />
          </View>
        ) : !permission.granted ? (
          <View style={[styles.permissionWrap, { paddingTop: topInset, paddingBottom: bottomInset }]}>
            <View style={[styles.permIconCircle, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBorder }]}>
              <Ionicons name="camera-outline" size={32} color={theme.primary} />
            </View>
            <Text style={styles.permTitle}>Camera access required</Text>
            <Text style={styles.permSub}>
              Allow camera permission to capture delivery receipt or load proof photos.
            </Text>
            <TouchableOpacity
              onPress={requestPermission}
              activeOpacity={0.85}
              style={[styles.permBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={[styles.permBtnText, { color: theme.primaryOn }]}>Allow Camera</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleClose} style={styles.cancelLink}>
              <Text style={styles.cancelLinkText}>Not now</Text>
            </TouchableOpacity>
          </View>
        ) : previewUri ? (
          <View style={styles.previewWrap}>
            <Image source={{ uri: previewUri }} style={styles.previewImage} resizeMode="cover" />
            <View style={[styles.topControls, { paddingTop: topInset + 10 }]}>
              <View style={styles.previewBadge}>
                <Ionicons name="checkmark-circle" size={14} color="#F59723" />
                <Text style={styles.previewBadgeText}>PHOTO PREVIEW</Text>
              </View>
            </View>
            <View style={[styles.previewActions, { paddingBottom: bottomInset + 12 }]}>
              <TouchableOpacity
                onPress={() => setPreviewUri(null)}
                activeOpacity={0.8}
                style={styles.retakeBtn}
              >
                <Ionicons name="refresh" size={18} color="#FFFFFF" />
                <Text style={styles.retakeBtnText}>Retake</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleConfirm}
                activeOpacity={0.85}
                style={[styles.useBtn, { backgroundColor: theme.primary }]}
              >
                <Ionicons name="checkmark" size={20} color={theme.primaryOn} />
                <Text style={[styles.useBtnText, { color: theme.primaryOn }]}>Use Photo</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.cameraStage}>
            <CameraView
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              facing={facing}
              flash={facing === 'back' ? flash : 'off'}
              zoom={zoom}
            />

            {/* Top Bar: Close, Flash, Camera Switch */}
            <View style={[styles.topControls, { paddingTop: topInset + 10 }]}>
              <TouchableOpacity
                onPress={handleClose}
                activeOpacity={0.75}
                style={styles.circleBtn}
                accessibilityLabel="Close camera"
              >
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>

              <View style={styles.topRightGroup}>
                {facing === 'back' ? (
                  <TouchableOpacity
                    onPress={cycleFlash}
                    activeOpacity={0.75}
                    style={[
                      styles.flashPill,
                      flash !== 'off' && { borderColor: '#F59723', backgroundColor: 'rgba(245,151,35,0.22)' },
                    ]}
                    accessibilityLabel="Toggle flash"
                  >
                    <Ionicons
                      name={flashIcon}
                      size={16}
                      color={flash !== 'off' ? '#F59723' : '#FFFFFF'}
                    />
                    <Text
                      style={[
                        styles.flashPillText,
                        flash !== 'off' && { color: '#F59723' },
                      ]}
                    >
                      {flashLabel}
                    </Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  onPress={flipCamera}
                  activeOpacity={0.75}
                  style={styles.circleBtn}
                  accessibilityLabel="Switch camera"
                >
                  <Ionicons name="camera-reverse-outline" size={22} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Bottom Controls: Zoom Bar + Shutter */}
            <View style={[styles.bottomControls, { paddingBottom: bottomInset + 12 }]}>
              <View style={styles.zoomBar}>
                <TouchableOpacity
                  onPress={() => adjustZoom(-0.1)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={styles.zoomStepBtn}
                >
                  <Ionicons name="remove" size={16} color="#FFFFFF" />
                </TouchableOpacity>

                {ZOOM_STEPS.map((z) => {
                  const active = Math.abs(zoom - z.value) < 0.08;
                  return (
                    <TouchableOpacity
                      key={z.label}
                      onPress={() => setZoom(z.value)}
                      activeOpacity={0.75}
                      style={[
                        styles.zoomPill,
                        active && { backgroundColor: '#F59723' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.zoomText,
                          active && { color: '#0A0A0A', fontWeight: '800' },
                        ]}
                      >
                        {z.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}

                <TouchableOpacity
                  onPress={() => adjustZoom(0.1)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={styles.zoomStepBtn}
                >
                  <Ionicons name="add" size={16} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <View style={styles.shutterRow}>
                <Text style={styles.cameraModeLabel}>
                  {facing === 'back' ? 'REAR' : 'FRONT'}
                </Text>

                <TouchableOpacity
                  onPress={takePhoto}
                  disabled={capturing}
                  activeOpacity={0.8}
                  style={styles.shutterOuter}
                  accessibilityLabel="Capture photo"
                >
                  <View style={styles.shutterInner}>
                    {capturing ? (
                      <ActivityIndicator size="small" color="#0A0A0A" />
                    ) : null}
                  </View>
                </TouchableOpacity>

                <TouchableOpacity onPress={flipCamera} style={styles.sideFlipTextBtn}>
                  <Text style={styles.cameraModeLabel}>FLIP</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  cameraStage: { flex: 1 },
  topControls: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    zIndex: 10,
  },
  topRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(10, 10, 10, 0.58)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flashPill: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(10, 10, 10, 0.58)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  flashPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  bottomControls: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    gap: 20,
  },
  zoomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(10, 10, 10, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  zoomStepBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  zoomText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  shutterRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  cameraModeLabel: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    width: 56,
    textAlign: 'center',
  },
  sideFlipTextBtn: {
    width: 56,
    alignItems: 'center',
  },
  shutterOuter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewWrap: { flex: 1, backgroundColor: '#000000' },
  previewImage: { flex: 1, width: '100%' },
  previewBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(10, 10, 10, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(245, 151, 35, 0.45)',
  },
  previewBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  previewActions: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  retakeBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  retakeBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  useBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  useBtnText: { fontSize: 15, fontWeight: '800' },
  permissionWrap: {
    flex: 1,
    backgroundColor: '#070707',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  permIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  permTitle: { color: '#F5F5F5', fontSize: 20, fontWeight: '800', textAlign: 'center' },
  permSub: {
    color: '#A3A3A3',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  permBtn: {
    width: '100%',
    minHeight: 50,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permBtnText: { fontSize: 15, fontWeight: '800' },
  cancelLink: { marginTop: 16, padding: 10 },
  cancelLinkText: { color: '#A3A3A3', fontSize: 14, fontWeight: '600' },
});
