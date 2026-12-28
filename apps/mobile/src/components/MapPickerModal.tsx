import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { CoalFlowPalette } from '../theme';

export interface SelectedLocation {
  lat: number;
  lng: number;
}

/**
 * Interactive zoomable map picker supporting both Normal (OSM) and Satellite
 * (Esri World Imagery) layers with zero API keys required on Android/iOS.
 */
export function MapPickerModal({
  visible,
  initialLat,
  initialLng,
  theme,
  onClose,
  onConfirm,
  onRequestGps,
}: {
  visible: boolean;
  initialLat: number;
  initialLng: number;
  theme: CoalFlowPalette;
  onClose: () => void;
  onConfirm: (loc: SelectedLocation) => void;
  onRequestGps?: () => Promise<SelectedLocation | null>;
}) {
  const insets = useSafeAreaInsets();
  const topInset =
    Platform.OS === 'android'
      ? Math.max(insets.top, RNStatusBar.currentHeight ?? 0, 24)
      : insets.top;
  const bottomInset = Math.max(insets.bottom, 16);

  const webRef = useRef<{ injectJavaScript: (script: string) => void } | null>(null);
  const WebViewComp = WebView as unknown as React.ComponentType<Record<string, unknown>>;
  const [mapStyle, setMapStyle] = useState<'normal' | 'satellite'>('normal');
  const [picked, setPicked] = useState<SelectedLocation>({
    lat: initialLat,
    lng: initialLng,
  });
  const [locating, setLocating] = useState(false);

  const html = useMemo(() => {
    const startLat = initialLat || 20.9517;
    const startLng = initialLng || 85.0985;
    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #0d0d0d; }
    .leaflet-control-attribution { font-size: 9px; opacity: 0.65; }
    .cf-pin {
      width: 24px; height: 24px; border-radius: 50%;
      background: #F59723; border: 3px solid #FFFFFF;
      box-shadow: 0 2px 10px rgba(0,0,0,0.45);
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var normalLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OSM'
    });
    var satelliteLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      attribution: '&copy; Esri'
    });
    var map = L.map('map', {
      center: [${startLat}, ${startLng}],
      zoom: 15,
      zoomControl: false,
      layers: [normalLayer]
    });
    var pinIcon = L.divIcon({
      className: '',
      html: '<div class="cf-pin"></div>',
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });
    var marker = L.marker([${startLat}, ${startLng}], { draggable: true, icon: pinIcon }).addTo(map);
    function send(lat, lng) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ lat: lat, lng: lng }));
      }
    }
    marker.on('dragend', function () {
      var p = marker.getLatLng();
      send(p.lat, p.lng);
    });
    map.on('click', function (e) {
      marker.setLatLng(e.latlng);
      send(e.latlng.lat, e.latlng.lng);
    });
    window.setMapMode = function(mode) {
      if (mode === 'satellite') {
        if (map.hasLayer(normalLayer)) map.removeLayer(normalLayer);
        if (!map.hasLayer(satelliteLayer)) satelliteLayer.addTo(map);
      } else {
        if (map.hasLayer(satelliteLayer)) map.removeLayer(satelliteLayer);
        if (!map.hasLayer(normalLayer)) normalLayer.addTo(map);
      }
    };
    window.focusCoords = function(lat, lng) {
      marker.setLatLng([lat, lng]);
      map.flyTo([lat, lng], 16, { duration: 0.6 });
      send(lat, lng);
    };
    window.zoomMap = function(delta) {
      map.setZoom(map.getZoom() + delta);
    };
  </script>
</body>
</html>`;
  }, [visible, initialLat, initialLng]);

  function handleMessage(event: WebViewMessageEvent) {
    try {
      const data = JSON.parse(event.nativeEvent.data) as { lat?: number; lng?: number };
      if (typeof data.lat === 'number' && typeof data.lng === 'number') {
        setPicked({ lat: data.lat, lng: data.lng });
      }
    } catch {
      // Ignore malformed messages
    }
  }

  function switchLayer(mode: 'normal' | 'satellite') {
    setMapStyle(mode);
    webRef.current?.injectJavaScript(`window.setMapMode && window.setMapMode('${mode}'); true;`);
  }

  function zoom(delta: number) {
    webRef.current?.injectJavaScript(`window.zoomMap && window.zoomMap(${delta}); true;`);
  }

  async function handleRecenterGps() {
    if (!onRequestGps || locating) return;
    setLocating(true);
    try {
      const loc = await onRequestGps();
      if (loc) {
        setPicked(loc);
        webRef.current?.injectJavaScript(
          `window.focusCoords && window.focusCoords(${loc.lat}, ${loc.lng}); true;`,
        );
      }
    } finally {
      setLocating(false);
    }
  }

  const coordsLabel = `${Math.abs(picked.lat).toFixed(5)}° ${picked.lat >= 0 ? 'N' : 'S'}, ${Math.abs(picked.lng).toFixed(5)}° ${picked.lng >= 0 ? 'E' : 'W'}`;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={[styles.root, { backgroundColor: theme.canvas }]}>
        <WebViewComp
          ref={webRef}
          source={{ html }}
          style={styles.map}
          onMessage={handleMessage}
          javaScriptEnabled
          domStorageEnabled
          startInLoadingState
          renderLoading={() => (
            <View style={[styles.loadingOverlay, { backgroundColor: theme.canvas }]}>
              <ActivityIndicator size="large" color={theme.primary} />
            </View>
          )}
        />

        {/* Top Bar: Close + Layer Toggle */}
        <View style={[styles.topBar, { paddingTop: topInset + 10 }]}>
          <TouchableOpacity
            onPress={onClose}
            activeOpacity={0.75}
            style={styles.floatingCircle}
            accessibilityLabel="Close map"
          >
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={styles.layerToggle}>
            <TouchableOpacity
              onPress={() => switchLayer('normal')}
              activeOpacity={0.8}
              style={[
                styles.layerBtn,
                mapStyle === 'normal' && { backgroundColor: '#F59723' },
              ]}
            >
              <Text
                style={[
                  styles.layerBtnText,
                  mapStyle === 'normal' && { color: '#0A0A0A', fontWeight: '800' },
                ]}
              >
                Normal
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => switchLayer('satellite')}
              activeOpacity={0.8}
              style={[
                styles.layerBtn,
                mapStyle === 'satellite' && { backgroundColor: '#F59723' },
              ]}
            >
              <Text
                style={[
                  styles.layerBtnText,
                  mapStyle === 'satellite' && { color: '#0A0A0A', fontWeight: '800' },
                ]}
              >
                Satellite
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Right Side Zoom & GPS Controls */}
        <View style={styles.sideControls}>
          <TouchableOpacity onPress={() => zoom(1)} activeOpacity={0.75} style={styles.floatingCircle}>
            <Ionicons name="add" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => zoom(-1)} activeOpacity={0.75} style={styles.floatingCircle}>
            <Ionicons name="remove" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          {onRequestGps ? (
            <TouchableOpacity
              onPress={handleRecenterGps}
              activeOpacity={0.75}
              style={[styles.floatingCircle, { marginTop: 8, borderColor: '#F59723' }]}
            >
              {locating ? (
                <ActivityIndicator size="small" color="#F59723" />
              ) : (
                <Ionicons name="locate" size={20} color="#F59723" />
              )}
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Bottom Confirmation Sheet */}
        <View
          style={[
            styles.bottomSheet,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              paddingBottom: bottomInset + 8,
            },
          ]}
        >
          <View style={styles.sheetHeader}>
            <View style={[styles.pinBadge, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBorder }]}>
              <Ionicons name="location" size={16} color={theme.primaryText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sheetHint, { color: theme.muted }]}>
                Tap map or drag pin to adjust
              </Text>
              <Text style={[styles.coordsText, { color: theme.ink }]}>{coordsLabel}</Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={() => {
              onConfirm(picked);
              onClose();
            }}
            activeOpacity={0.85}
            style={[styles.confirmBtn, { backgroundColor: theme.primary }]}
          >
            <Ionicons name="checkmark" size={18} color={theme.primaryOn} />
            <Text style={[styles.confirmBtnText, { color: theme.primaryOn }]}>
              Use this location
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  map: { flex: 1 },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  floatingCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(10, 10, 10, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  layerToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(10, 10, 10, 0.78)',
    borderRadius: 999,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  layerBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  layerBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  sideControls: {
    position: 'absolute',
    right: 16,
    bottom: 168,
    gap: 8,
  },
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 18,
    paddingTop: 16,
    gap: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pinBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetHint: { fontSize: 12, fontWeight: '600' },
  coordsText: { fontSize: 14, fontWeight: '800', marginTop: 1 },
  confirmBtn: {
    minHeight: 48,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  confirmBtnText: { fontSize: 15, fontWeight: '800' },
});
