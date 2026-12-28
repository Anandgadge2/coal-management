import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  SafeAreaProvider,
  initialWindowMetrics,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import * as Location from 'expo-location';
import { CameraModal } from './src/components/CameraModal';
import { FeedbackModal, type FeedbackModalState } from './src/components/FeedbackModal';
import { CoalFlowHaulAnimation } from './src/components/CoalFlowHaulAnimation';
import { MapPickerModal, type SelectedLocation } from './src/components/MapPickerModal';
import {
  NotificationsModal,
  type NotificationItem,
} from './src/components/NotificationsModal';
import {
  ApiError,
  DEFAULT_API_URL,
  apiRequest,
  clearOfflineQueue,
  clearWorkspaceCache,
  enqueueOfflineCommand,
  flushOfflineQueue,
  loadMobileUser,
  loadOfflineQueue,
  loadThemeMode,
  loadWorkspaceCache,
  removeOfflineCommand,
  saveAuthToken,
  saveMobileUser,
  saveThemeMode,
  saveWorkspaceCache,
  setApiBaseUrl,
  type MobileUser,
  type PendingCommand,
} from './src/lib/api';
import { LOCALE_OPTIONS, tr, type MobileLocale } from './src/i18n';
import {
  SHADOW,
  getStatusTone,
  getTheme,
  type CoalFlowPalette,
  type ThemeMode,
} from './src/theme';

type DriverTab = 'home' | 'trips' | 'pass' | 'grievances' | 'profile';
type TransporterTab = 'home' | 'checkin' | 'queue' | 'trips' | 'profile';
type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface TripItem {
  id: string;
  code: string;
  plate_no?: string;
  site_name?: string;
  destination_name?: string;
  planned_kg?: string;
  state?: string;
  pass_token?: string;
}

interface QueueItem {
  id: string;
  seq: string;
  plate_no: string;
  driver_name: string;
  point_name: string;
  status: string;
  last_match_reason?: string | null;
}

interface CaseItem {
  id: string;
  ticketCode?: string;
  ticket_no?: string;
  tripId?: string;
  category?: string;
  jurisdiction?: string;
  district_code?: string;
  landmark?: string | null;
  ownerQueue?: string;
  status?: string;
  deliveryState?: string;
  occurredAt?: string;
  createdAt?: string;
  created_at?: string;
}

interface MasterOptions {
  pools: Array<{ id: string; name: string }>;
  reportingPoints: Array<{ id: string; pool_id: string; name: string }>;
  vehicles: Array<{ id: string; plate_no: string; capacity_kg: string }>;
  drivers: Array<{ id: string; name: string }>;
  destinations: Array<{ id: string; name: string }>;
}

const GRIEVANCE_CATEGORIES: Array<{
  key: 'rto' | 'revenue' | 'stoppage' | 'unclear';
  label: string;
  icon: IconName;
}> = [
  { key: 'rto', label: 'RTO', icon: 'car-outline' },
  { key: 'revenue', label: 'Revenue', icon: 'cash-outline' },
  { key: 'stoppage', label: 'Stoppage', icon: 'hand-left-outline' },
  { key: 'unclear', label: 'Other', icon: 'help-circle-outline' },
];

function formatRole(role?: string): string {
  if (!role) return 'Member';
  return role
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function formatDisplayName(name?: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'User';
  if (cleaned === cleaned.toLowerCase()) {
    return cleaned
      .split(/[\s._-]+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }
  return cleaned;
}

function StatusBadge({
  label,
  theme,
  styles,
}: {
  label?: string | null;
  theme: CoalFlowPalette;
  styles: ReturnType<typeof createStyles>;
}) {
  const tone = getStatusTone(label, theme);
  return (
    <View style={[styles.statusBadge, { backgroundColor: tone.bg, borderColor: tone.border }]}>
      <View style={[styles.statusDot, { backgroundColor: tone.text }]} />
      <Text style={[styles.statusBadgeText, { color: tone.text }]}>
        {(label || 'active').replace(/_/g, ' ')}
      </Text>
    </View>
  );
}

function SectionHeading({
  icon,
  title,
  subtitle,
  theme,
  styles,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  theme: CoalFlowPalette;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.sectionHeadingIcon}>
        <Ionicons name={icon} size={18} color={theme.primaryText} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.sectionHeadingTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionHeadingSub}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

function KpiCard({
  icon,
  label,
  value,
  bg,
  border,
  accent,
  iconBg,
  iconColor,
  styles,
}: {
  icon: IconName;
  label: string;
  value: string | number;
  bg: string;
  border: string;
  accent: string;
  iconBg: string;
  iconColor: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={[styles.kpiCard, { backgroundColor: bg, borderColor: border }]}>
      <View style={styles.kpiTop}>
        <View style={[styles.kpiIconWrap, { backgroundColor: iconBg }]}>
          <Ionicons name={icon} size={16} color={iconColor} />
        </View>
        <Text style={styles.kpiValue}>{value}</Text>
      </View>
      <Text style={[styles.kpiLabel, { color: accent }]}>{label}</Text>
    </View>
  );
}

function PickerGroup({
  label,
  icon,
  options,
  selectedId,
  onSelect,
  theme,
  styles,
}: {
  label: string;
  icon: IconName;
  options: Array<{ id: string; label: string }>;
  selectedId: string;
  onSelect: (id: string) => void;
  theme: CoalFlowPalette;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.pickerGroup}>
      <View style={styles.pickerLabelRow}>
        <Ionicons name={icon} size={14} color={theme.muted} />
        <Text style={styles.labelInline}>{label}</Text>
      </View>
      {options.length === 0 ? (
        <View style={styles.emptyInline}>
          <Ionicons name="information-circle-outline" size={16} color={theme.mutedLight} />
          <Text style={styles.emptyInlineText}>No options loaded — tap refresh above.</Text>
        </View>
      ) : (
        <View style={styles.chipWrap}>
          {options.map((opt) => {
            const active = selectedId === opt.id;
            return (
              <TouchableOpacity
                key={opt.id}
                onPress={() => onSelect(opt.id)}
                activeOpacity={0.75}
                style={[styles.chip, active && styles.chipActive]}
              >
                {active && (
                  <Ionicons name="checkmark-circle" size={15} color={theme.primaryOn} />
                )}
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
}

function EmptyState({
  icon,
  title,
  subtitle,
  theme,
  styles,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  theme: CoalFlowPalette;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={[styles.emptyCard, theme.mode === 'light' && SHADOW.card]}>
      <View style={styles.emptyIconCircle}>
        <Ionicons name={icon} size={26} color={theme.primaryText} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySub}>{subtitle}</Text>
    </View>
  );
}

function RefreshButton({
  refreshing,
  onPress,
  theme,
  styles,
}: {
  refreshing: boolean;
  onPress: () => void;
  theme: CoalFlowPalette;
  styles: ReturnType<typeof createStyles>;
}) {
  const spinAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    if (refreshing) {
      spinAnim.setValue(0);
      loop = Animated.loop(
        Animated.timing(spinAnim, {
          toValue: 1,
          duration: 750,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      );
      loop.start();
    } else {
      spinAnim.stopAnimation();
      spinAnim.setValue(0);
    }
    return () => {
      loop?.stop();
    };
  }, [refreshing, spinAnim]);

  const rotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={refreshing}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel="Refresh data"
      style={[styles.headerIconBtn, refreshing && { opacity: 0.75 }]}
    >
      <Animated.View style={{ transform: [{ rotate }] }}>
        <Ionicons name="refresh" size={18} color={theme.navInk} />
      </Animated.View>
    </TouchableOpacity>
  );
}

function NotificationBellButton({
  unreadCount,
  theme,
  onPress,
  styles,
}: {
  unreadCount: number;
  theme: CoalFlowPalette;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={
        unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'
      }
      style={styles.headerIconBtn}
    >
      <Ionicons
        name={unreadCount > 0 ? 'notifications' : 'notifications-outline'}
        size={18}
        color={unreadCount > 0 ? theme.primary : theme.navInk}
      />
      {unreadCount > 0 && (
        <View style={styles.headerNotifBadge}>
          <Text style={styles.headerNotifBadgeText}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

function ThemeToggleButton({
  theme,
  onToggle,
  styles,
}: {
  theme: CoalFlowPalette;
  onToggle: () => void;
  styles: ReturnType<typeof createStyles>;
}) {
  const isDark = theme.mode === 'dark';
  return (
    <TouchableOpacity
      onPress={onToggle}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      style={styles.headerIconBtn}
    >
      <Ionicons
        name={isDark ? 'sunny-outline' : 'moon-outline'}
        size={18}
        color={isDark ? theme.primary : theme.navInk}
      />
    </TouchableOpacity>
  );
}

function CoalFlowApp() {
  const insets = useSafeAreaInsets();
  const androidBarHeight = Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 0) : 0;
  const topInset =
    Platform.OS === 'android'
      ? Math.max(insets.top, androidBarHeight, 24)
      : insets.top;
  const bottomInset = Math.max(insets.bottom, 10);

  const [booting, setBooting] = useState(true);
  const [themeMode, setThemeMode] = useState<ThemeMode>('dark');
  const [locale, setLocale] = useState<MobileLocale>('en-IN');
  const [user, setUser] = useState<MobileUser | null>(null);

  const theme = useMemo(() => getTheme(themeMode), [themeMode]);
  const styles = useMemo(() => createStyles(theme), [theme]);

  // Auth form (production-clean: no exposed API URL field or hardcoded demo email)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Navigation
  const [driverTab, setDriverTab] = useState<DriverTab>('home');
  const [transporterTab, setTransporterTab] = useState<TransporterTab>('home');

  // Data
  const [refreshing, setRefreshing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [trips, setTrips] = useState<TripItem[]>([]);
  const [queueItems, setQueueItems] = useState<QueueItem[]>([]);
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [master, setMaster] = useState<MasterOptions>({
    pools: [],
    reportingPoints: [],
    vehicles: [],
    drivers: [],
    destinations: [],
  });
  const [pendingQueue, setPendingQueue] = useState<PendingCommand[]>([]);
  const [syncing, setSyncing] = useState(false);

  // Notifications
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifModalVisible, setNotifModalVisible] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifMarkingAll, setNotifMarkingAll] = useState(false);
  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => n.state === 'unread').length,
    [notifications],
  );

  // Animations (native driver for crisp 60fps transitions)
  const bootPulse = useRef(new Animated.Value(0.92)).current;
  const authHeaderAnim = useRef(new Animated.Value(0)).current;
  const authTitleAnim = useRef(new Animated.Value(0)).current;
  const authCardAnim = useRef(new Animated.Value(0)).current;
  const tabFadeAnim = useRef(new Animated.Value(1)).current;

  // Grievance form (offline-first + automatic GPS + map picker)
  const [caseCategory, setCaseCategory] = useState<'revenue' | 'rto' | 'stoppage' | 'unclear'>(
    'rto',
  );
  const [otherCategoryDetail, setOtherCategoryDetail] = useState('');
  const [caseLandmark, setCaseLandmark] = useState('');
  const [caseText, setCaseText] = useState('');
  const [submittingGrievance, setSubmittingGrievance] = useState(false);
  const [mapPickerVisible, setMapPickerVisible] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'ready' | 'denied' | 'error'>(
    'idle',
  );
  const [gpsCoords, setGpsCoords] = useState<{
    lat: number;
    lng: number;
    accuracy?: number | null;
    place?: string | null;
  } | null>(null);

  // Delivery proof form (Driver + optional camera photo)
  const [receivedTonnes, setReceivedTonnes] = useState('');
  const [proofRef, setProofRef] = useState('');
  const [deliveryPhotoUri, setDeliveryPhotoUri] = useState<string | null>(null);
  const [cameraVisible, setCameraVisible] = useState(false);
  const [submittingDeliveryId, setSubmittingDeliveryId] = useState<string | null>(null);
  const [submittingCheckIn, setSubmittingCheckIn] = useState(false);

  // Portal-themed animated feedback modal
  const [feedback, setFeedback] = useState<FeedbackModalState>({
    visible: false,
    tone: 'success',
    title: '',
    message: '',
  });

  // FIFO check-in form (Transporter)
  const [poolId, setPoolId] = useState('');
  const [pointId, setPointId] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [driverId, setDriverId] = useState('');
  const [dest1, setDest1] = useState('');
  const [dest2, setDest2] = useState('');
  const [dest3, setDest3] = useState('');

  // Countdown tick (seconds remaining from 30m default reporting window)
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    (async () => {
      const [savedUser, savedCmds, savedTheme, cached] = await Promise.all([
        loadMobileUser(),
        loadOfflineQueue(),
        loadThemeMode(),
        loadWorkspaceCache(),
      ]);
      // Always bind app to the configured production endpoint
      await setApiBaseUrl(DEFAULT_API_URL);
      setThemeMode(savedTheme);
      // Hydrate immediately from local cache for instant first paint
      if (cached) {
        if (Array.isArray(cached.trips)) setTrips(cached.trips as TripItem[]);
        if (Array.isArray(cached.queueItems)) setQueueItems(cached.queueItems as QueueItem[]);
        if (Array.isArray(cached.cases)) setCases(cached.cases as CaseItem[]);
        if (Array.isArray(cached.notifications)) {
          setNotifications(cached.notifications as NotificationItem[]);
        }
        if (cached.master && typeof cached.master === 'object') {
          setMaster(cached.master as MasterOptions);
        }
        if (cached.lastSyncedAt) setLastSyncedAt(cached.lastSyncedAt);
      }
      setUser(savedUser);
      setPendingQueue(savedCmds);
      setBooting(false);
    })();
  }, []);

  const toggleTheme = useCallback(async () => {
    const next: ThemeMode = themeMode === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
    await saveThemeMode(next);
  }, [themeMode]);

  const setExplicitTheme = useCallback(async (mode: ThemeMode) => {
    setThemeMode(mode);
    await saveThemeMode(mode);
  }, []);

  // Boot logo pulse animation
  useEffect(() => {
    if (!booting) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bootPulse, {
          toValue: 1.06,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(bootPulse, {
          toValue: 0.94,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [booting, bootPulse]);

  // Staggered entrance animation when showing login screen
  useEffect(() => {
    if (booting || user) return;
    authHeaderAnim.setValue(0);
    authTitleAnim.setValue(0);
    authCardAnim.setValue(0);
    Animated.stagger(90, [
      Animated.timing(authHeaderAnim, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(authTitleAnim, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(authCardAnim, {
        toValue: 1,
        friction: 8,
        tension: 65,
        useNativeDriver: true,
      }),
    ]).start();
  }, [booting, user, authHeaderAnim, authTitleAnim, authCardAnim]);

  // Subtle fade transition when changing tabs
  useEffect(() => {
    if (!user) return;
    tabFadeAnim.setValue(0.65);
    Animated.timing(tabFadeAnim, {
      toValue: 1,
      duration: 200,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start();
  }, [driverTab, transporterTab, user, tabFadeAnim]);

  const loadWorkspaceData = useCallback(async () => {
    if (!user) return;
    setRefreshing(true);
    setSyncError(null);
    const shouldFetchCases = user.role === 'driver' || user.role === 'case_worker';
    try {
      const requests: Array<Promise<unknown>> = [
        apiRequest<{ items?: TripItem[] }>('/trips'),
        apiRequest<{ items?: QueueItem[] }>('/queue'),
        apiRequest<MasterOptions>('/master-options'),
        apiRequest<{ items?: NotificationItem[] }>('/notifications'),
      ];
      if (shouldFetchCases) {
        requests.push(apiRequest<{ items?: CaseItem[] }>('/cases'));
      }

      const results = await Promise.allSettled(requests);
      const [tripsRes, qRes, mRes, nRes, cRes] = results;

      const failedMessages: string[] = [];
      let unauthorized = false;

      const checkError = (label: string, r: PromiseSettledResult<unknown>) => {
        if (r.status === 'rejected') {
          const reason = r.reason;
          if (reason instanceof ApiError && reason.status === 401) {
            unauthorized = true;
          } else {
            const msg = reason instanceof Error ? reason.message : 'Network error';
            failedMessages.push(`${label}: ${msg}`);
          }
        }
      };

      let nextTrips = trips;
      let nextQueue = queueItems;
      let nextMaster = master;
      let nextCases = cases;
      let nextNotifications = notifications;

      if (tripsRes.status === 'fulfilled') {
        nextTrips = (tripsRes.value as { items?: TripItem[] }).items ?? [];
        setTrips(nextTrips);
      } else {
        checkError('Trips', tripsRes);
      }

      if (qRes.status === 'fulfilled') {
        nextQueue = (qRes.value as { items?: QueueItem[] }).items ?? [];
        setQueueItems(nextQueue);
      } else {
        checkError('Queue', qRes);
      }

      if (mRes.status === 'fulfilled') {
        nextMaster = mRes.value as MasterOptions;
        setMaster(nextMaster);
      } else {
        checkError('Options', mRes);
      }

      if (nRes.status === 'fulfilled') {
        nextNotifications = (nRes.value as { items?: NotificationItem[] }).items ?? [];
        setNotifications(nextNotifications);
      }

      if (shouldFetchCases && cRes) {
        if (cRes.status === 'fulfilled') {
          nextCases = (cRes.value as { items?: CaseItem[] }).items ?? [];
          setCases(nextCases);
        } else {
          checkError('Grievances', cRes);
        }
      }

      if (unauthorized) {
        await Promise.all([saveAuthToken(null), saveMobileUser(null), clearWorkspaceCache()]);
        setUser(null);
        setTrips([]);
        setQueueItems([]);
        setCases([]);
        setNotifications([]);
        setAuthError('Your session expired. Please sign in again.');
        return;
      }

      if (failedMessages.length > 0) {
        setSyncError(failedMessages[0]);
      } else {
        const now = new Date();
        const stamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        setLastSyncedAt(stamp);
        void saveWorkspaceCache({
          trips: nextTrips,
          queueItems: nextQueue,
          cases: nextCases,
          notifications: nextNotifications,
          master: nextMaster,
          lastSyncedAt: stamp,
        });
      }
    } finally {
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) loadWorkspaceData();
  }, [user, loadWorkspaceData]);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    setNotifLoading(true);
    try {
      const res = await apiRequest<{ items?: NotificationItem[] }>('/notifications');
      const items = Array.isArray(res.items) ? res.items : [];
      setNotifications(items);
    } catch {
      // Keep existing cached notifications on transient network failures
    } finally {
      setNotifLoading(false);
    }
  }, [user]);

  const handleOpenNotifications = useCallback(() => {
    setNotifModalVisible(true);
    void loadNotifications();
  }, [loadNotifications]);

  const handleMarkNotificationRead = useCallback(async (id: string) => {
    const readAt = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, state: 'read', read_at: readAt } : n)),
    );
    try {
      await apiRequest('/notifications', {
        method: 'PATCH',
        body: JSON.stringify({ id }),
      });
    } catch {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, state: 'unread', read_at: null } : n)),
      );
    }
  }, []);

  const handleMarkAllNotificationsRead = useCallback(async () => {
    if (notifMarkingAll) return;
    setNotifMarkingAll(true);
    const snapshot = notifications;
    const readAt = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) => (n.state === 'unread' ? { ...n, state: 'read', read_at: readAt } : n)),
    );
    try {
      await apiRequest('/notifications', {
        method: 'PATCH',
        body: JSON.stringify({ markAll: true }),
      });
    } catch {
      setNotifications(snapshot);
    } finally {
      setNotifMarkingAll(false);
    }
  }, [notifMarkingAll, notifications]);

  const handleOpenNotificationHref = useCallback(
    (href: string) => {
      const isDriverRole = user?.role === 'driver';
      const path = href.toLowerCase();
      if (path.startsWith('/cases') || path.startsWith('/incidents')) {
        if (isDriverRole) setDriverTab('grievances');
      } else if (path.startsWith('/queue')) {
        if (!isDriverRole) setTransporterTab('queue');
      } else if (path.startsWith('/driver')) {
        if (isDriverRole) setDriverTab('trips');
      } else if (path.startsWith('/trips') || path.startsWith('/allocations')) {
        if (isDriverRole) setDriverTab('trips');
        else setTransporterTab('trips');
      }
    },
    [user?.role],
  );

  async function handleLogin() {
    setAuthError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setAuthError('Please enter your email or user ID.');
      return;
    }
    if (!password) {
      setAuthError('Please enter your password.');
      return;
    }

    setAuthBusy(true);
    try {
      await setApiBaseUrl(DEFAULT_API_URL);
      const data = await apiRequest<{
        token?: string;
        actor?: {
          userId: string;
          displayName: string;
          email: string;
          membership: {
            role: string;
            orgId: string;
            orgName: string;
            orgKind?: string;
            siteName?: string | null;
          };
        };
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: trimmedEmail, password }),
      });

      if (data.token) {
        await saveAuthToken(data.token);
      }

      const actor = data.actor;
      const loggedUser: MobileUser = {
        userId: actor?.userId || 'local-user',
        displayName: actor?.displayName || trimmedEmail.split('@')[0],
        email: actor?.email || trimmedEmail,
        role: actor?.membership?.role || 'driver',
        orgId: actor?.membership?.orgId || '',
        orgName: actor?.membership?.orgName || 'CoalFlow Fleet',
        orgKind: actor?.membership?.orgKind,
        siteName: actor?.membership?.siteName ?? null,
      };
      await saveMobileUser(loggedUser);
      setPassword('');
      // Always land on Home screen after signing in
      setDriverTab('home');
      setTransporterTab('home');
      setSyncError(null);
      setUser(loggedUser);
    } catch (e) {
      setAuthError(
        e instanceof Error
          ? e.message
          : 'Unable to sign in. Please check your credentials and connection.',
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    await Promise.all([saveAuthToken(null), saveMobileUser(null), clearWorkspaceCache()]);
    setDriverTab('home');
    setTransporterTab('home');
    setUser(null);
    setTrips([]);
    setQueueItems([]);
    setCases([]);
    setNotifications([]);
    setNotifModalVisible(false);
    setSyncError(null);
    setLastSyncedAt(null);
  }

  async function handleClearQueue() {
    Alert.alert(
      'Clear offline queue?',
      'This will remove all stuck/pending offline items from this device. Live synced data on the server will not be affected.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear all',
          style: 'destructive',
          onPress: async () => {
            await clearOfflineQueue();
            setPendingQueue([]);
          },
        },
      ],
    );
  }

  async function handleRemoveQueueItem(key: string) {
    const next = await removeOfflineCommand(key);
    setPendingQueue(next);
  }

  const handleMapSelect = useCallback(async (loc: SelectedLocation) => {
    setGpsCoords({ lat: loc.lat, lng: loc.lng, accuracy: null, place: null });
    setGpsStatus('ready');
    try {
      const rev = await Location.reverseGeocodeAsync({
        latitude: loc.lat,
        longitude: loc.lng,
      });
      const first = rev[0];
      if (first) {
        const place = [first.name || first.street, first.city || first.subregion]
          .filter(Boolean)
          .slice(0, 2)
          .join(', ');
        setGpsCoords((prev) => (prev ? { ...prev, place } : prev));
      }
    } catch {
      // Optional reverse geocoding
    }
  }, []);

  const fetchGpsCoords = useCallback(async (): Promise<SelectedLocation | null> => {
    setGpsStatus('loading');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setGpsStatus('denied');
        return null;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      let place: string | null = null;
      try {
        const rev = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
        const first = rev[0];
        if (first) {
          place = [first.name || first.street, first.city || first.subregion, first.region]
            .filter(Boolean)
            .slice(0, 2)
            .join(', ');
        }
      } catch {
        // Reverse geocoding is optional
      }
      setGpsCoords({
        lat,
        lng,
        accuracy: pos.coords.accuracy,
        place,
      });
      setGpsStatus('ready');
      return { lat, lng };
    } catch {
      setGpsStatus('error');
      return null;
    }
  }, []);

  const captureCurrentLocation = useCallback(async () => {
    await fetchGpsCoords();
  }, [fetchGpsCoords]);

  // Automatically fetch GPS location when Driver opens the Grievances tab
  useEffect(() => {
    if (user?.role === 'driver' && driverTab === 'grievances' && gpsStatus === 'idle') {
      captureCurrentLocation();
    }
  }, [user, driverTab, gpsStatus, captureCurrentLocation]);

  async function handleSyncNow() {
    setSyncing(true);
    try {
      const res = await flushOfflineQueue();
      setPendingQueue(res.remaining);
      if (res.remaining.length > 0 && res.firstError) {
        const hasFailed = res.remaining.some((c) => c.status === 'failed');
        setFeedback({
          visible: true,
          tone: 'warning',
          title: 'Sync incomplete',
          message: `Sent ${res.sent} item(s). ${res.remaining.length} failed.\n\nReason: ${res.firstError}`,
          primaryLabel: 'OK',
          secondaryLabel: hasFailed ? 'Clear failed' : undefined,
          onSecondary: hasFailed
            ? async () => {
                await clearOfflineQueue();
                setPendingQueue([]);
              }
            : undefined,
        });
      } else {
        setFeedback({
          visible: true,
          tone: 'info',
          title: 'Sync complete',
          message:
            res.remaining.length === 0
              ? `All offline items are synced (${res.sent} sent).`
              : `Sent ${res.sent} item(s). ${res.remaining.length} remaining in queue.`,
          primaryLabel: 'Done',
        });
      }
      await loadWorkspaceData();
    } finally {
      setSyncing(false);
    }
  }

  function formatCoordsText(lat: number, lng: number): string {
    const latDir = lat >= 0 ? 'N' : 'S';
    const lngDir = lng >= 0 ? 'E' : 'W';
    return `${Math.abs(lat).toFixed(5)}° ${latDir}, ${Math.abs(lng).toFixed(5)}° ${lngDir}`;
  }

  async function submitGrievance() {
    if (submittingGrievance) return;
    const desc = caseText.trim();
    const otherText = otherCategoryDetail.trim();
    if (caseCategory === 'unclear' && !otherText) {
      setFeedback({
        visible: true,
        tone: 'error',
        title: 'Specify issue type',
        message: 'Please enter what the "Other" issue is about.',
        primaryLabel: 'Got it',
      });
      return;
    }
    if (desc.length < 10) {
      setFeedback({
        visible: true,
        tone: 'error',
        title: 'More detail needed',
        message: 'Please describe what happened in at least 10 characters.',
        primaryLabel: 'Got it',
      });
      return;
    }
    const tripId = trips[0]?.id;
    if (!tripId) {
      setFeedback({
        visible: true,
        tone: 'warning',
        title: 'No assigned trip',
        message: 'Grievances must be linked to an assigned trip. Tap refresh once assigned.',
        primaryLabel: 'OK',
      });
      return;
    }

    setSubmittingGrievance(true);
    const fullDescription =
      caseCategory === 'unclear' && otherText ? `[${otherText}] ${desc}` : desc;
    const gpsTag = gpsCoords
      ? `${gpsCoords.place ? `${gpsCoords.place} ` : ''}(${gpsCoords.lat.toFixed(5)}, ${gpsCoords.lng.toFixed(5)})`
      : '';
    const combinedLandmark = [caseLandmark.trim(), gpsTag].filter(Boolean).join(' · ');

    const payload = {
      tripId,
      category: caseCategory,
      occurredAt: new Date().toISOString(),
      description: fullDescription,
      landmark: combinedLandmark || undefined,
    };
    const key = `grv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    // Optimistic UI: prepend instant entry, clear form, show confirmation right away
    const optimisticId = `temp-${Date.now()}`;
    const optimisticItem: CaseItem = {
      id: optimisticId,
      ticketCode: 'SUBMITTING',
      tripId,
      category: caseCategory,
      jurisdiction: gpsCoords?.place || 'Sending to queue',
      status: 'received',
    };
    setCases((prev) => [optimisticItem, ...prev]);

    try {
      const created = await apiRequest<{ ticketCode?: string }>('/cases', {
        method: 'POST',
        headers: { 'Idempotency-Key': key },
        body: JSON.stringify(payload),
      });
      setCaseText('');
      setCaseLandmark('');
      setOtherCategoryDetail('');
      // Update optimistic card immediately with real ticket code, refresh silently in background
      setCases((prev) =>
        prev.map((c) =>
          c.id === optimisticId
            ? {
                ...c,
                ticketCode: created.ticketCode || 'SUBMITTED',
                jurisdiction: gpsCoords?.place || 'Routed to queue',
              }
            : c,
        ),
      );
      setFeedback({
        visible: true,
        tone: 'success',
        title: 'Grievance Submitted',
        badgeText: created.ticketCode || undefined,
        message: 'Your private report has been received. Your transporter cannot view it.',
        primaryLabel: 'Done',
      });
      void loadWorkspaceData();
    } catch (e) {
      setCases((prev) => prev.filter((c) => c.id !== optimisticId));
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
        setFeedback({
          visible: true,
          tone: 'error',
          title: 'Could not submit',
          message: e.message,
          primaryLabel: 'OK',
        });
        return;
      }
      const next = await enqueueOfflineCommand({
        key,
        operation: 'grievance.create',
        endpoint: '/cases',
        method: 'POST',
        body: payload,
      });
      setPendingQueue(next);
      setCaseText('');
      setCaseLandmark('');
      setOtherCategoryDetail('');
      setFeedback({
        visible: true,
        tone: 'warning',
        title: 'Saved on device',
        message: 'No connection right now. Your report will send automatically when you tap Sync.',
        primaryLabel: 'OK',
      });
    } finally {
      setSubmittingGrievance(false);
    }
  }

  async function submitDeliveryProof(tripId: string) {
    if (submittingDeliveryId) return;
    const receivedKg = Math.round(Number(receivedTonnes) * 1000);
    if (!Number.isSafeInteger(receivedKg) || receivedKg <= 0) {
      setFeedback({
        visible: true,
        tone: 'error',
        title: 'Invalid quantity',
        message: 'Enter a positive received quantity in tonnes.',
        primaryLabel: 'OK',
      });
      return;
    }
    setSubmittingDeliveryId(tripId);
    const baseRef = proofRef.trim() || `POD-${Date.now()}`;
    const payload = {
      receivedKg,
      proofRef: baseRef,
      note: deliveryPhotoUri ? 'Photo proof captured on device' : undefined,
    };
    const key = `pod-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    try {
      await apiRequest(`/trips/${tripId}/arrival`, {
        method: 'POST',
        headers: { 'Idempotency-Key': key },
        body: JSON.stringify(payload),
      });
      setReceivedTonnes('');
      setProofRef('');
      setDeliveryPhotoUri(null);
      setFeedback({
        visible: true,
        tone: 'success',
        title: 'Delivery Submitted',
        badgeText: baseRef,
        message: 'Receiver confirmation is now pending for this trip.',
        primaryLabel: 'Done',
      });
      void loadWorkspaceData();
    } catch (e) {
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
        setFeedback({
          visible: true,
          tone: 'error',
          title: 'Could not submit',
          message: e.message,
          primaryLabel: 'OK',
        });
        return;
      }
      const next = await enqueueOfflineCommand({
        key,
        operation: 'delivery.arrival',
        endpoint: `/trips/${tripId}/arrival`,
        method: 'POST',
        body: payload,
      });
      setPendingQueue(next);
      setFeedback({
        visible: true,
        tone: 'warning',
        title: 'Saved on device',
        message: 'No connection right now. Delivery proof will send when you tap Sync.',
        primaryLabel: 'OK',
      });
    } finally {
      setSubmittingDeliveryId(null);
    }
  }

  async function submitCheckIn() {
    if (submittingCheckIn) return;
    const dests = [dest1, dest2, dest3];
    if (!poolId || !pointId || !vehicleId || !driverId) {
      setFeedback({
        visible: true,
        tone: 'error',
        title: 'Missing fields',
        message: 'Select Pool, Reporting Point, Vehicle, and Driver.',
        primaryLabel: 'OK',
      });
      return;
    }
    if (dests.some((d) => !d) || new Set(dests).size !== 3) {
      setFeedback({
        visible: true,
        tone: 'error',
        title: 'Invalid destinations',
        message: 'Select 3 distinct destination preferences.',
        primaryLabel: 'OK',
      });
      return;
    }
    setSubmittingCheckIn(true);
    try {
      const res = await apiRequest<{ seq: string }>('/queue/check-in', {
        method: 'POST',
        body: JSON.stringify({
          poolId,
          pointId,
          vehicleId,
          driverId,
          destinationIds: dests,
        }),
      });
      setFeedback({
        visible: true,
        tone: 'success',
        title: 'Checked In',
        badgeText: `FIFO #${res.seq}`,
        message: 'Your vehicle has joined the queue.',
        primaryLabel: 'View Queue',
      });
      setTransporterTab('queue');
      void loadWorkspaceData();
    } catch (e) {
      setFeedback({
        visible: true,
        tone: 'error',
        title: 'Check-in failed',
        message: e instanceof Error ? e.message : 'Unable to check in.',
        primaryLabel: 'OK',
      });
    } finally {
      setSubmittingCheckIn(false);
    }
  }

  if (booting) {
    return (
      <View style={[styles.bootScreen, { paddingTop: topInset, paddingBottom: bottomInset }]}>
        <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
        <Animated.View style={[styles.bootLogo, { transform: [{ scale: bootPulse }] }]}>
          <Ionicons name="layers" size={30} color={theme.primaryOn} />
        </Animated.View>
        <Text style={styles.bootTitle}>CoalFlow Field</Text>
        <Text style={styles.bootSub}>Coal Dispatch & Fleet Operations</Text>
        <ActivityIndicator size="small" color={theme.primary} style={{ marginTop: 24 }} />
      </View>
    );
  }

  const isDriver = user?.role === 'driver';
  const filteredPoints = poolId
    ? master.reportingPoints.filter((p) => p.pool_id === poolId)
    : master.reportingPoints;

  const remainingSec = Math.max(0, 30 * 60 - (tick % (30 * 60)));
  const countdownText = `${String(Math.floor(remainingSec / 60)).padStart(2, '0')}:${String(
    remainingSec % 60,
  ).padStart(2, '0')}`;

  const selectedDests = [dest1, dest2, dest3].filter(Boolean);
  const hasDuplicateDest =
    selectedDests.length > 0 && new Set(selectedDests).size !== selectedDests.length;

  // ===================== PRODUCTION AUTH / LOGIN SCREEN =====================
  if (!user) {
    return (
      <View style={styles.authRoot}>
        <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={[
              styles.authScroll,
              { paddingTop: topInset + 12, paddingBottom: bottomInset + 24 },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            {/* Top Utility Bar: Brand Version + Theme Toggle */}
            <Animated.View
              style={[
                styles.authTopBar,
                {
                  opacity: authHeaderAnim,
                  transform: [
                    {
                      translateY: authHeaderAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-10, 0],
                      }),
                    },
                  ],
                },
              ]}
            >
              <View style={styles.authBrandMini}>
                <View style={styles.brandMarkSmall}>
                  <Ionicons name="layers" size={18} color={theme.primaryOn} />
                </View>
                <Text style={styles.authBrandMiniText}>COALFLOW</Text>
              </View>
              <ThemeToggleButton theme={theme} onToggle={toggleTheme} styles={styles} />
            </Animated.View>

            {/* Centered Production Card */}
            <View style={styles.authMain}>
              <Animated.View
                style={[
                  styles.authHeadingBlock,
                  {
                    opacity: authTitleAnim,
                    transform: [
                      {
                        translateY: authTitleAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [16, 0],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <CoalFlowHaulAnimation theme={theme} />
                <Text style={styles.authTitle}>{tr('appTitle', locale)}</Text>
                <Text style={styles.authSubtitle}>Dispatch & Fleet</Text>
              </Animated.View>

              <Animated.View
                style={[
                  styles.authCard,
                  theme.mode === 'light' && SHADOW.elevated,
                  {
                    opacity: authCardAnim,
                    transform: [
                      {
                        translateY: authCardAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [22, 0],
                        }),
                      },
                      {
                        scale: authCardAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.97, 1],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <View style={styles.authCardAccent} />
                <View style={styles.authCardBody}>
                <Text style={styles.authCardHeading}>{tr('signIn', locale)}</Text>
                <Text style={styles.authCardSub}>
                  Use your CoalFlow account credentials
                </Text>

                {authError ? (
                  <View style={styles.errorBanner}>
                    <Ionicons name="alert-circle" size={17} color={theme.dangerText} />
                    <Text style={styles.errorBannerText}>{authError}</Text>
                  </View>
                ) : null}

                <Text style={styles.label}>{tr('emailLabel', locale)}</Text>
                <View
                  style={[
                    styles.inputWrap,
                    focusedField === 'email' && styles.inputWrapFocused,
                  ]}
                >
                  <Ionicons
                    name="mail-outline"
                    size={18}
                    color={focusedField === 'email' ? theme.primaryText : theme.mutedLight}
                  />
                  <TextInput
                    value={email}
                    onChangeText={(v) => {
                      setEmail(v);
                      if (authError) setAuthError(null);
                    }}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => setFocusedField(null)}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    textContentType="emailAddress"
                    autoComplete="email"
                    placeholder="name@company.com"
                    placeholderTextColor={theme.mutedLight}
                    style={styles.inputInner}
                  />
                </View>

                <Text style={styles.label}>{tr('passwordLabel', locale)}</Text>
                <View
                  style={[
                    styles.inputWrap,
                    focusedField === 'password' && styles.inputWrapFocused,
                  ]}
                >
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color={focusedField === 'password' ? theme.primaryText : theme.mutedLight}
                  />
                  <TextInput
                    value={password}
                    onChangeText={(v) => {
                      setPassword(v);
                      if (authError) setAuthError(null);
                    }}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => setFocusedField(null)}
                    secureTextEntry={!showPassword}
                    textContentType="password"
                    autoComplete="password"
                    placeholder="Enter your password"
                    placeholderTextColor={theme.mutedLight}
                    style={styles.inputInner}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword((v) => !v)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={19}
                      color={theme.mutedLight}
                    />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  disabled={authBusy}
                  onPress={handleLogin}
                  activeOpacity={0.85}
                  style={[styles.primaryBtn, authBusy && { opacity: 0.8 }]}
                >
                  {authBusy ? (
                    <>
                      <ActivityIndicator size="small" color={theme.primaryOn} />
                      <Text style={styles.primaryBtnText}>Signing in...</Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.primaryBtnText}>{tr('signIn', locale)}</Text>
                      <Ionicons name="arrow-forward" size={18} color={theme.primaryOn} />
                    </>
                  )}
                </TouchableOpacity>
                </View>
              </Animated.View>
            </View>

            {/* Footer */}
            <View style={styles.authFooter}>
              <Ionicons name="shield-checkmark-outline" size={14} color={theme.mutedLight} />
              <Text style={styles.authFooterText}>
                Secured session · v1.0.6
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    );
  }

  // ===================== MAIN APP =====================
  const activeTrip = trips[0];
  const displayName = formatDisplayName(user.displayName || user.email.split('@')[0]);
  const formattedRole = formatRole(user.role);
  const headerSubtitle =
    displayName.toLowerCase() === formattedRole.toLowerCase()
      ? user.orgName || formattedRole
      : `${displayName} · ${formattedRole}`;
  const initials = displayName
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const tabs: Array<{
    key: string;
    label: string;
    icon: IconName;
    iconActive: IconName;
  }> = isDriver
    ? [
        { key: 'home', label: tr('tabHome', locale), icon: 'home-outline', iconActive: 'home' },
        {
          key: 'trips',
          label: tr('tabTrips', locale),
          icon: 'navigate-outline',
          iconActive: 'navigate',
        },
        {
          key: 'pass',
          label: tr('tabPass', locale),
          icon: 'qr-code-outline',
          iconActive: 'qr-code',
        },
        {
          key: 'grievances',
          label: tr('tabGrievances', locale),
          icon: 'shield-checkmark-outline',
          iconActive: 'shield-checkmark',
        },
        {
          key: 'profile',
          label: tr('tabProfile', locale),
          icon: 'person-circle-outline',
          iconActive: 'person-circle',
        },
      ]
    : [
        { key: 'home', label: tr('tabHome', locale), icon: 'home-outline', iconActive: 'home' },
        {
          key: 'checkin',
          label: tr('tabCheckIn', locale),
          icon: 'add-circle-outline',
          iconActive: 'add-circle',
        },
        { key: 'queue', label: tr('tabQueue', locale), icon: 'list-outline', iconActive: 'list' },
        {
          key: 'trips',
          label: tr('tabTrips', locale),
          icon: 'navigate-outline',
          iconActive: 'navigate',
        },
        {
          key: 'profile',
          label: tr('tabProfile', locale),
          icon: 'person-circle-outline',
          iconActive: 'person-circle',
        },
      ];

  const currentTab = isDriver ? driverTab : transporterTab;
  const tabTitleMap: Record<string, string> = {
    home: tr('appTitle', locale),
    trips: tr('tabTrips', locale),
    pass: 'Digital Gate Pass',
    grievances: tr('tabGrievances', locale),
    checkin: tr('fifoCheckIn', locale),
    queue: 'Live FIFO Queue',
    profile: tr('tabProfile', locale),
  };

  return (
    <View style={styles.root}>
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />

      {/* Safe-Area Portal-Matched Header */}
      <View style={[styles.header, { paddingTop: topInset + 10 }]}>
        <View style={styles.headerLeft}>
          <View style={styles.headerLogo}>
            <Ionicons name="layers" size={19} color={theme.primaryOn} />
          </View>
          <View style={styles.headerTitleWrap}>
            <Text style={styles.headerTitle} numberOfLines={1} ellipsizeMode="tail">
              {tabTitleMap[currentTab] || tr('appTitle', locale)}
            </Text>
            <Text style={styles.headerSub} numberOfLines={1} ellipsizeMode="tail">
              {headerSubtitle}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          {pendingQueue.length > 0 && (
            <View style={styles.headerWarnBadge}>
              <Ionicons name="cloud-offline" size={12} color={theme.warnText} />
              <Text style={styles.headerWarnText}>{pendingQueue.length}</Text>
            </View>
          )}
          <NotificationBellButton
            unreadCount={unreadNotifCount}
            theme={theme}
            onPress={handleOpenNotifications}
            styles={styles}
          />
          <ThemeToggleButton theme={theme} onToggle={toggleTheme} styles={styles} />
          <RefreshButton
            refreshing={refreshing}
            onPress={loadWorkspaceData}
            theme={theme}
            styles={styles}
          />
        </View>
      </View>

      <ScrollView
        style={styles.body}
        contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={loadWorkspaceData}
            tintColor={theme.primary}
            colors={[theme.primary]}
            progressBackgroundColor={theme.surface}
          />
        }
      >
        <Animated.View style={{ opacity: tabFadeAnim }}>
          {syncError ? (
            <TouchableOpacity
              onPress={loadWorkspaceData}
              activeOpacity={0.8}
              style={styles.syncErrorBanner}
            >
              <Ionicons name="alert-circle" size={16} color={theme.warnText} />
              <Text style={styles.syncErrorText} numberOfLines={2}>
                {syncError} — Tap to retry
              </Text>
              <Ionicons name="refresh" size={15} color={theme.warnText} />
            </TouchableOpacity>
          ) : null}

          {/* =================== HOME TAB =================== */}
        {currentTab === 'home' && (
          <View style={styles.section}>
            <View style={[styles.heroCard, theme.mode === 'light' && SHADOW.elevated]}>
              <View style={styles.heroTopRow}>
                <View style={styles.heroPill}>
                  <View style={styles.heroPulseDot} />
                  <Text style={styles.heroPillText}>
                    {isDriver ? tr('nextPickup', locale) : 'LIVE FIFO POOL'}
                  </Text>
                </View>
                {isDriver && activeTrip ? (
                  <View style={styles.heroClock}>
                    <Ionicons name="time-outline" size={13} color={theme.primary} />
                    <Text style={styles.heroClockText}>{countdownText}</Text>
                  </View>
                ) : null}
              </View>

              <Text style={styles.heroMetric}>
                {isDriver
                  ? activeTrip?.code || 'No active trip'
                  : `${queueItems.length} in queue`}
              </Text>

              <View style={styles.heroMetaRow}>
                <Ionicons
                  name={isDriver ? 'car-sport' : 'analytics'}
                  size={15}
                  color={theme.primary}
                />
                <Text style={styles.heroMeta}>
                  {isDriver
                    ? activeTrip
                      ? `${activeTrip.plate_no ?? 'Assigned vehicle'} · ${activeTrip.site_name || 'Mine'} → ${activeTrip.destination_name || 'Plant'}`
                      : 'Assigned trips will appear here automatically.'
                    : `${trips.length} trips synced · ${master.vehicles.length} vehicles ready`}
                </Text>
              </View>
            </View>

            <View style={styles.kpiGrid}>
              <KpiCard
                icon="navigate"
                label="Trips"
                value={trips.length}
                bg={theme.surface}
                border={theme.border}
                accent={theme.primaryText}
                iconBg={theme.primary}
                iconColor={theme.primaryOn}
                styles={styles}
              />
              {isDriver ? (
                <KpiCard
                  icon="shield-checkmark"
                  label="Grievances"
                  value={cases.length}
                  bg={theme.surface}
                  border={theme.border}
                  accent={theme.infoText}
                  iconBg={theme.infoBg}
                  iconColor={theme.infoText}
                  styles={styles}
                />
              ) : (
                <KpiCard
                  icon="list"
                  label="In Queue"
                  value={queueItems.length}
                  bg={theme.surface}
                  border={theme.border}
                  accent={theme.infoText}
                  iconBg={theme.infoBg}
                  iconColor={theme.infoText}
                  styles={styles}
                />
              )}
              <KpiCard
                icon={pendingQueue.length > 0 ? 'cloud-upload' : 'cloud-done'}
                label="Pending"
                value={pendingQueue.length}
                bg={theme.surface}
                border={pendingQueue.length > 0 ? theme.warnBorder : theme.border}
                accent={pendingQueue.length > 0 ? theme.warnText : theme.successText}
                iconBg={pendingQueue.length > 0 ? theme.warnBg : theme.successBg}
                iconColor={pendingQueue.length > 0 ? theme.warnText : theme.successText}
                styles={styles}
              />
              <KpiCard
                icon={isDriver ? 'time' : 'bus'}
                label={isDriver ? 'Window' : 'Vehicles'}
                value={isDriver ? (activeTrip ? countdownText : '—') : master.vehicles.length}
                bg={theme.surface}
                border={theme.border}
                accent={theme.slateText}
                iconBg={theme.slateBg}
                iconColor={theme.slateText}
                styles={styles}
              />
            </View>

            <Text style={styles.groupLabel}>Quick Actions</Text>
            <View style={styles.quickRow}>
              {isDriver ? (
                <>
                  <TouchableOpacity
                    style={[styles.quickBtn, theme.mode === 'light' && SHADOW.card]}
                    onPress={() => setDriverTab('pass')}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.quickIcon, { backgroundColor: theme.primary }]}>
                      <Ionicons name="qr-code" size={19} color={theme.primaryOn} />
                    </View>
                    <Text style={styles.quickLabel}>QR Pass</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.quickBtn, theme.mode === 'light' && SHADOW.card]}
                    onPress={() => setDriverTab('grievances')}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.quickIcon, { backgroundColor: theme.infoBg, borderWidth: 1, borderColor: theme.infoBorder }]}>
                      <Ionicons name="shield-checkmark" size={19} color={theme.infoText} />
                    </View>
                    <Text style={styles.quickLabel}>Grievance</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <TouchableOpacity
                    style={[styles.quickBtn, theme.mode === 'light' && SHADOW.card]}
                    onPress={() => setTransporterTab('checkin')}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.quickIcon, { backgroundColor: theme.primary }]}>
                      <Ionicons name="add-circle" size={19} color={theme.primaryOn} />
                    </View>
                    <Text style={styles.quickLabel}>FIFO Check-In</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.quickBtn, theme.mode === 'light' && SHADOW.card]}
                    onPress={() => setTransporterTab('queue')}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.quickIcon, { backgroundColor: theme.infoBg, borderWidth: 1, borderColor: theme.infoBorder }]}>
                      <Ionicons name="list" size={19} color={theme.infoText} />
                    </View>
                    <Text style={styles.quickLabel}>Queue Monitor</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>

            <View style={[styles.card, theme.mode === 'light' && SHADOW.card]}>
              <SectionHeading
                icon={pendingQueue.length > 0 ? 'cloud-upload' : 'checkmark-circle'}
                title="Updates & Sync"
                subtitle={
                  pendingQueue.length === 0
                    ? lastSyncedAt
                      ? `Up to date · ${lastSyncedAt}`
                      : 'Up to date'
                    : `${pendingQueue.length} update(s) waiting to send`
                }
                theme={theme}
                styles={styles}
              />
              <TouchableOpacity
                disabled={syncing}
                onPress={handleSyncNow}
                activeOpacity={0.8}
                style={[styles.secondaryBtn, syncing && { opacity: 0.8 }]}
              >
                {syncing ? (
                  <>
                    <ActivityIndicator size="small" color={theme.primaryText} />
                    <Text style={styles.secondaryBtnText}>Syncing...</Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="sync" size={16} color={theme.primaryText} />
                    <Text style={styles.secondaryBtnText}>{tr('syncNow', locale)}</Text>
                  </>
                )}
              </TouchableOpacity>
              {pendingQueue.length > 0 ? (
                <TouchableOpacity
                  onPress={handleClearQueue}
                  activeOpacity={0.8}
                  style={styles.subtleDangerLink}
                >
                  <Ionicons name="trash-outline" size={14} color={theme.dangerText} />
                  <Text style={styles.subtleDangerLinkText}>Clear stuck offline items</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        )}

        {/* =================== QR PASS TAB (Driver) =================== */}
        {isDriver && driverTab === 'pass' && (
          <View style={styles.section}>
            <View style={[styles.passCard, theme.mode === 'light' && SHADOW.elevated]}>
              <View style={styles.passHeader}>
                <View style={styles.rowBetween}>
                  <View style={styles.heroPill}>
                    <Ionicons name="shield-checkmark" size={12} color={theme.primaryOn} />
                    <Text style={styles.heroPillText}>DIGITAL GATE PASS</Text>
                  </View>
                  {activeTrip ? (
                    <View style={styles.heroClock}>
                      <Ionicons name="time-outline" size={13} color={theme.primary} />
                      <Text style={styles.heroClockText}>{countdownText}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.passCode}>
                  {activeTrip?.code || 'NO ACTIVE TRIP'}
                </Text>
                <Text style={styles.passPlate}>
                  {activeTrip?.plate_no || 'Vehicle pending assignment'}
                </Text>
              </View>

              <View style={styles.passPerforation}>
                <View style={styles.notchLeft} />
                <View style={styles.dashedLine} />
                <View style={styles.notchRight} />
              </View>

              <View style={styles.passBody}>
                {activeTrip ? (
                  <>
                    <View style={styles.qrFrame}>
                      <QRCode
                        value={activeTrip.pass_token || activeTrip.code}
                        size={196}
                        color="#0A0A0A"
                        backgroundColor="#FFFFFF"
                      />
                    </View>
                    <Text style={styles.passHint}>
                      Present this QR pass at the mine reporting gate for verification.
                    </Text>
                    <View style={styles.passMetaStrip}>
                      <Ionicons name="location" size={15} color={theme.primaryText} />
                      <Text style={styles.passMetaText}>
                        {activeTrip.site_name || 'Mine'} → {activeTrip.destination_name || 'Plant'}
                      </Text>
                    </View>
                  </>
                ) : (
                  <View style={styles.passEmptyState}>
                    <View style={styles.emptyIconCircle}>
                      <Ionicons name="qr-code-outline" size={28} color={theme.primaryText} />
                    </View>
                    <Text style={styles.emptyTitle}>No gate pass available</Text>
                    <Text style={styles.emptySub}>
                      Your scannable QR gate pass will appear here once a coal dispatch trip is
                      assigned to you.
                    </Text>
                    <TouchableOpacity
                      onPress={loadWorkspaceData}
                      disabled={refreshing}
                      activeOpacity={0.8}
                      style={[styles.secondaryBtn, { paddingHorizontal: 20, marginTop: 18 }]}
                    >
                      {refreshing ? (
                        <ActivityIndicator size="small" color={theme.primaryText} />
                      ) : (
                        <>
                          <Ionicons name="refresh" size={16} color={theme.primaryText} />
                          <Text style={styles.secondaryBtnText}>Refresh trips</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          </View>
        )}

        {/* =================== GRIEVANCES TAB (Driver) =================== */}
        {isDriver && driverTab === 'grievances' && (
          <View style={styles.section}>
            <View style={[styles.card, theme.mode === 'light' && SHADOW.card]}>
              <SectionHeading
                icon="shield-checkmark"
                title={tr('raiseGrievance', locale)}
                subtitle="Offline-capable private ticket"
                theme={theme}
                styles={styles}
              />

              <View style={styles.privacyBanner}>
                <Ionicons name="lock-closed" size={15} color={theme.successText} />
                <Text style={styles.privacyBannerText}>{tr('grievancePrivacy', locale)}</Text>
              </View>

              <Text style={styles.label}>Category</Text>
              <View style={styles.catGrid}>
                {GRIEVANCE_CATEGORIES.map((cat) => {
                  const active = caseCategory === cat.key;
                  return (
                    <TouchableOpacity
                      key={cat.key}
                      onPress={() => {
                        setCaseCategory(cat.key);
                        if (cat.key !== 'unclear') setOtherCategoryDetail('');
                      }}
                      activeOpacity={0.75}
                      style={[styles.catCard, active && styles.chipActive]}
                    >
                      <Ionicons
                        name={cat.icon}
                        size={17}
                        color={active ? theme.primaryOn : theme.muted}
                      />
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {cat.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {caseCategory === 'unclear' ? (
                <View style={{ marginTop: 2 }}>
                  <Text style={styles.label}>Specify issue type</Text>
                  <View style={styles.inputWrap}>
                    <Ionicons name="create-outline" size={17} color={theme.primaryText} />
                    <TextInput
                      value={otherCategoryDetail}
                      onChangeText={setOtherCategoryDetail}
                      placeholder="e.g. Weighbridge slip, Gate delay..."
                      placeholderTextColor={theme.mutedLight}
                      style={styles.inputInner}
                    />
                  </View>
                </View>
              ) : null}

              <Text style={styles.label}>Location / Landmark</Text>
              <View style={styles.gpsCard}>
                <View style={styles.gpsIconWrap}>
                  <Ionicons
                    name={gpsStatus === 'ready' ? 'navigate' : 'location-outline'}
                    size={16}
                    color={
                      gpsStatus === 'ready'
                        ? theme.primaryText
                        : gpsStatus === 'denied' || gpsStatus === 'error'
                          ? theme.warnText
                          : theme.mutedLight
                    }
                  />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  {gpsStatus === 'loading' ? (
                    <Text style={styles.gpsCoordsText}>Locating...</Text>
                  ) : gpsStatus === 'ready' && gpsCoords ? (
                    <>
                      <Text style={styles.gpsCoordsText} numberOfLines={1}>
                        {formatCoordsText(gpsCoords.lat, gpsCoords.lng)}
                      </Text>
                      <Text style={styles.gpsSubText} numberOfLines={1}>
                        {gpsCoords.place ? `${gpsCoords.place}` : 'Pinned location'}
                        {gpsCoords.accuracy ? ` · ±${Math.round(gpsCoords.accuracy)}m` : ''}
                      </Text>
                    </>
                  ) : gpsStatus === 'denied' ? (
                    <>
                      <Text style={styles.gpsCoordsText}>Location permission needed</Text>
                      <Text style={styles.gpsSubText}>Use GPS or pick on map</Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.gpsCoordsText}>No location selected</Text>
                      <Text style={styles.gpsSubText}>Fetch GPS or pick on map</Text>
                    </>
                  )}
                </View>
              </View>

              <View style={styles.locationBtnRow}>
                <TouchableOpacity
                  onPress={captureCurrentLocation}
                  disabled={gpsStatus === 'loading'}
                  activeOpacity={0.75}
                  style={styles.locationActionBtn}
                >
                  {gpsStatus === 'loading' ? (
                    <ActivityIndicator size="small" color={theme.primaryText} />
                  ) : (
                    <Ionicons name="locate" size={15} color={theme.primaryText} />
                  )}
                  <Text style={styles.locationActionText}>
                    {gpsStatus === 'loading' ? 'Locating...' : 'Use GPS'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setMapPickerVisible(true)}
                  activeOpacity={0.75}
                  style={styles.locationActionBtn}
                >
                  <Ionicons name="map-outline" size={15} color={theme.primaryText} />
                  <Text style={styles.locationActionText}>Pick on Map</Text>
                </TouchableOpacity>
              </View>

              <View style={[styles.inputWrap, { marginTop: 10 }]}>
                <Ionicons name="flag-outline" size={16} color={theme.mutedLight} />
                <TextInput
                  value={caseLandmark}
                  onChangeText={setCaseLandmark}
                  placeholder="Optional landmark note"
                  placeholderTextColor={theme.mutedLight}
                  style={styles.inputInner}
                />
              </View>

              <Text style={styles.label}>Description</Text>
              <TextInput
                value={caseText}
                onChangeText={setCaseText}
                multiline
                numberOfLines={4}
                placeholder="Describe what happened..."
                placeholderTextColor={theme.mutedLight}
                style={styles.textArea}
              />

              <TouchableOpacity
                disabled={submittingGrievance}
                onPress={submitGrievance}
                activeOpacity={0.85}
                style={[styles.primaryBtn, submittingGrievance && { opacity: 0.8 }]}
              >
                {submittingGrievance ? (
                  <>
                    <ActivityIndicator size="small" color={theme.primaryOn} />
                    <Text style={styles.primaryBtnText}>Submitting...</Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="paper-plane" size={17} color={theme.primaryOn} />
                    <Text style={styles.primaryBtnText}>{tr('submitGrievance', locale)}</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            <View style={[styles.card, theme.mode === 'light' && SHADOW.card]}>
              <SectionHeading
                icon="document-text"
                title={`My Grievance History (${cases.length})`}
                theme={theme}
                styles={styles}
              />
              {cases.length === 0 ? (
                <View style={styles.emptyInline}>
                  <Ionicons name="file-tray-outline" size={18} color={theme.mutedLight} />
                  <Text style={styles.emptyInlineText}>No submitted tickets yet.</Text>
                </View>
              ) : (
                cases.map((c) => {
                  const ticket = c.ticketCode || c.ticket_no || c.id.slice(0, 8).toUpperCase();
                  const sub = c.jurisdiction || c.district_code || c.landmark || '';
                  return (
                    <View key={c.id} style={styles.listRow}>
                      <View style={styles.rowBetween}>
                        <View style={styles.inlineRow}>
                          <Ionicons name="ticket" size={16} color={theme.primaryText} />
                          <Text style={styles.rowTitle}>{ticket}</Text>
                        </View>
                        <StatusBadge
                          label={c.status || 'received'}
                          theme={theme}
                          styles={styles}
                        />
                      </View>
                      <Text style={styles.rowMeta}>
                        {(c.category || 'unclear').toUpperCase()}
                        {sub ? ` · ${sub}` : ''}
                      </Text>
                    </View>
                  );
                })
              )}
            </View>
          </View>
        )}

        {/* =================== FIFO CHECK-IN TAB (Transporter) =================== */}
        {!isDriver && transporterTab === 'checkin' && (
          <View style={styles.section}>
            <View style={[styles.card, theme.mode === 'light' && SHADOW.card]}>
              <SectionHeading
                icon="add-circle"
                title={tr('fifoCheckIn', locale)}
                subtitle="Select verified fleet records and 3 distinct destinations."
                theme={theme}
                styles={styles}
              />

              <View style={styles.stepDivider}>
                <Text style={styles.stepLabel}>1. POOL & REPORTING POINT</Text>
              </View>
              <PickerGroup
                label="Queue Pool"
                icon="layers-outline"
                options={master.pools.map((p) => ({ id: p.id, label: p.name }))}
                selectedId={poolId}
                onSelect={(id) => {
                  setPoolId(id);
                  setPointId('');
                }}
                theme={theme}
                styles={styles}
              />
              <PickerGroup
                label="Reporting Point"
                icon="location-outline"
                options={filteredPoints.map((p) => ({ id: p.id, label: p.name }))}
                selectedId={pointId}
                onSelect={setPointId}
                theme={theme}
                styles={styles}
              />

              <View style={styles.stepDivider}>
                <Text style={styles.stepLabel}>2. VEHICLE & DRIVER</Text>
              </View>
              <PickerGroup
                label="Vehicle"
                icon="car-sport-outline"
                options={master.vehicles.map((v) => ({
                  id: v.id,
                  label: `${v.plate_no} (${(Number(v.capacity_kg) / 1000).toFixed(0)}t)`,
                }))}
                selectedId={vehicleId}
                onSelect={setVehicleId}
                theme={theme}
                styles={styles}
              />
              <PickerGroup
                label="Driver"
                icon="person-outline"
                options={master.drivers.map((d) => ({ id: d.id, label: d.name }))}
                selectedId={driverId}
                onSelect={setDriverId}
                theme={theme}
                styles={styles}
              />

              <View style={styles.stepDivider}>
                <Text style={styles.stepLabel}>3. RANKED DESTINATIONS (3 DISTINCT)</Text>
              </View>
              {hasDuplicateDest && (
                <View style={styles.warnBanner}>
                  <Ionicons name="warning" size={15} color={theme.warnText} />
                  <Text style={styles.warnBannerText}>
                    Each preference must be a different destination.
                  </Text>
                </View>
              )}
              <PickerGroup
                label="Preference 1"
                icon="flag-outline"
                options={master.destinations.map((d) => ({ id: d.id, label: d.name }))}
                selectedId={dest1}
                onSelect={setDest1}
                theme={theme}
                styles={styles}
              />
              <PickerGroup
                label="Preference 2"
                icon="flag-outline"
                options={master.destinations.map((d) => ({ id: d.id, label: d.name }))}
                selectedId={dest2}
                onSelect={setDest2}
                theme={theme}
                styles={styles}
              />
              <PickerGroup
                label="Preference 3"
                icon="flag-outline"
                options={master.destinations.map((d) => ({ id: d.id, label: d.name }))}
                selectedId={dest3}
                onSelect={setDest3}
                theme={theme}
                styles={styles}
              />

              <TouchableOpacity
                disabled={submittingCheckIn}
                onPress={submitCheckIn}
                activeOpacity={0.85}
                style={[styles.primaryBtn, submittingCheckIn && { opacity: 0.8 }]}
              >
                {submittingCheckIn ? (
                  <>
                    <ActivityIndicator size="small" color={theme.primaryOn} />
                    <Text style={styles.primaryBtnText}>Submitting...</Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="add-circle" size={18} color={theme.primaryOn} />
                    <Text style={styles.primaryBtnText}>{tr('submitCheckIn', locale)}</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* =================== QUEUE MONITOR TAB (Transporter) =================== */}
        {!isDriver && transporterTab === 'queue' && (
          <View style={styles.section}>
            <View style={styles.summaryStrip}>
              <Ionicons name="layers" size={16} color={theme.primaryText} />
              <Text style={styles.summaryStripText}>
                {queueItems.length} truck(s) in immutable FIFO queue
              </Text>
            </View>

            {queueItems.length === 0 ? (
              <EmptyState
                icon="file-tray-outline"
                title="Queue is empty"
                subtitle="No trucks are currently waiting in the FIFO queue. Check in a vehicle from the Check-In tab."
                theme={theme}
                styles={styles}
              />
            ) : (
              queueItems.map((q) => (
                <View key={q.id} style={[styles.card, theme.mode === 'light' && SHADOW.card]}>
                  <View style={styles.rowBetween}>
                    <View style={styles.inlineRow}>
                      <View style={styles.seqBadge}>
                        <Text style={styles.seqBadgeText}>#{q.seq}</Text>
                      </View>
                      <Text style={styles.cardTitle}>{q.plate_no}</Text>
                    </View>
                    <StatusBadge label={q.status} theme={theme} styles={styles} />
                  </View>

                  <View style={styles.metaList}>
                    <View style={styles.metaItem}>
                      <Ionicons name="person" size={14} color={theme.mutedLight} />
                      <Text style={styles.metaItemText}>{q.driver_name}</Text>
                    </View>
                    <View style={styles.metaItem}>
                      <Ionicons name="location" size={14} color={theme.mutedLight} />
                      <Text style={styles.metaItemText}>{q.point_name}</Text>
                    </View>
                  </View>

                  {q.last_match_reason ? (
                    <View style={styles.reasonBox}>
                      <Ionicons name="information-circle" size={14} color={theme.infoText} />
                      <Text style={styles.reasonText}>{q.last_match_reason}</Text>
                    </View>
                  ) : null}
                </View>
              ))
            )}
          </View>
        )}

        {/* =================== TRIPS TAB =================== */}
        {currentTab === 'trips' && (
          <View style={styles.section}>
            {trips.length === 0 ? (
              <EmptyState
                icon="navigate"
                title="No trips assigned"
                subtitle="Active and completed coal dispatch trips will appear here once assigned."
                theme={theme}
                styles={styles}
              />
            ) : (
              trips.map((t) => (
                <View key={t.id} style={[styles.card, theme.mode === 'light' && SHADOW.card]}>
                  <View style={styles.rowBetween}>
                    <View style={styles.inlineRow}>
                      <View style={styles.tripIconWrap}>
                        <Ionicons name="cube" size={18} color={theme.primaryOn} />
                      </View>
                      <View>
                        <Text style={styles.cardTitle}>{t.code}</Text>
                        <Text style={styles.cardSubMuted}>{t.plate_no || '—'}</Text>
                      </View>
                    </View>
                    <StatusBadge
                      label={t.state || 'assigned'}
                      theme={theme}
                      styles={styles}
                    />
                  </View>

                  <View style={styles.routeBox}>
                    <View style={styles.routeRow}>
                      <View style={styles.routeDotOrigin} />
                      <Text style={styles.routeText}>{t.site_name || 'Mine'}</Text>
                    </View>
                    <View style={styles.routeLine} />
                    <View style={styles.routeRow}>
                      <Ionicons name="location" size={14} color={theme.primary} />
                      <Text style={styles.routeText}>{t.destination_name || 'Plant'}</Text>
                    </View>
                  </View>

                  {t.planned_kg && (
                    <View style={styles.tonnageChip}>
                      <Ionicons name="scale" size={14} color={theme.slateText} />
                      <Text style={styles.tonnageText}>
                        Planned: {(Number(t.planned_kg) / 1000).toFixed(3)} t
                      </Text>
                    </View>
                  )}

                  {isDriver && (
                    <View style={styles.podSection}>
                      <Text style={styles.stepLabel}>SUBMIT DELIVERY PROOF</Text>
                      <View style={[styles.inputWrap, { marginTop: 8 }]}>
                        <Ionicons name="scale-outline" size={17} color={theme.mutedLight} />
                        <TextInput
                          value={receivedTonnes}
                          onChangeText={setReceivedTonnes}
                          keyboardType="decimal-pad"
                          placeholder="Received tonnes (e.g. 24.5)"
                          placeholderTextColor={theme.mutedLight}
                          style={styles.inputInner}
                        />
                      </View>
                      <View style={[styles.inputWrap, { marginTop: 8 }]}>
                        <Ionicons name="receipt-outline" size={17} color={theme.mutedLight} />
                        <TextInput
                          value={proofRef}
                          onChangeText={setProofRef}
                          placeholder="Receipt / POD number"
                          placeholderTextColor={theme.mutedLight}
                          style={styles.inputInner}
                        />
                      </View>

                      <Text style={styles.photoLabel}>DELIVERY PHOTO (OPTIONAL)</Text>
                      {deliveryPhotoUri ? (
                        <View style={styles.photoPreviewCard}>
                          <Image
                            source={{ uri: deliveryPhotoUri }}
                            style={styles.photoThumb}
                            resizeMode="cover"
                          />
                          <View style={{ flex: 1, gap: 6 }}>
                            <Text style={styles.photoAttachedTitle}>Photo attached</Text>
                            <View style={styles.photoActionRow}>
                              <TouchableOpacity
                                onPress={() => setCameraVisible(true)}
                                activeOpacity={0.75}
                                style={styles.photoMiniBtn}
                              >
                                <Ionicons name="camera-outline" size={14} color={theme.primaryText} />
                                <Text style={styles.photoMiniBtnText}>Retake</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                onPress={() => setDeliveryPhotoUri(null)}
                                activeOpacity={0.75}
                                style={[styles.photoMiniBtn, styles.photoMiniDanger]}
                              >
                                <Ionicons name="trash-outline" size={14} color={theme.dangerText} />
                                <Text style={[styles.photoMiniBtnText, { color: theme.dangerText }]}>
                                  Remove
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        </View>
                      ) : (
                        <TouchableOpacity
                          onPress={() => setCameraVisible(true)}
                          activeOpacity={0.72}
                          style={styles.photoDropBtn}
                        >
                          <View style={styles.photoDropIcon}>
                            <Ionicons name="camera" size={18} color={theme.primaryText} />
                          </View>
                          <Text style={styles.photoDropTitle}>Open Camera</Text>
                          <Ionicons name="chevron-forward" size={16} color={theme.mutedLight} style={{ marginLeft: 'auto' }} />
                        </TouchableOpacity>
                      )}

                      <TouchableOpacity
                        disabled={submittingDeliveryId === t.id}
                        onPress={() => submitDeliveryProof(t.id)}
                        activeOpacity={0.8}
                        style={[
                          styles.secondaryBtn,
                          submittingDeliveryId === t.id && { opacity: 0.8 },
                        ]}
                      >
                        {submittingDeliveryId === t.id ? (
                          <>
                            <ActivityIndicator size="small" color={theme.primaryText} />
                            <Text style={styles.secondaryBtnText}>Submitting...</Text>
                          </>
                        ) : (
                          <>
                            <Ionicons name="checkmark-done" size={17} color={theme.primaryText} />
                            <Text style={styles.secondaryBtnText}>Send Delivery Proof</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ))
            )}
          </View>
        )}

        {/* =================== PROFILE TAB (Minimalist Modern) =================== */}
        {currentTab === 'profile' && (
          <View style={styles.section}>
            {/* Clean Compact Identity Card */}
            <View style={[styles.card, theme.mode === 'light' && SHADOW.card]}>
              <View style={styles.profileHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{initials}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.profileName} numberOfLines={1}>
                    {displayName}
                  </Text>
                  <Text style={styles.profileEmail} numberOfLines={1}>
                    {user.email}
                  </Text>
                  <View style={styles.profileMetaRow}>
                    <StatusBadge label={formattedRole} theme={theme} styles={styles} />
                    <Text style={styles.profileOrgInline} numberOfLines={1}>
                      {user.orgName}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Single Grouped Settings Card */}
            <View style={[styles.settingsGroup, theme.mode === 'light' && SHADOW.card]}>
              {/* Sync Row */}
              <View style={styles.settingRow}>
                <View style={styles.infoIconBox}>
                  <Ionicons
                    name={pendingQueue.length > 0 ? 'cloud-upload-outline' : 'checkmark-circle-outline'}
                    size={16}
                    color={pendingQueue.length > 0 ? theme.warnText : theme.primaryText}
                  />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.settingTitle}>Sync</Text>
                  <Text style={styles.settingSub} numberOfLines={1}>
                    {pendingQueue.length > 0
                      ? `${pendingQueue.length} waiting to send`
                      : lastSyncedAt
                        ? `Updated ${lastSyncedAt}`
                        : 'Up to date'}
                  </Text>
                </View>
                <TouchableOpacity
                  disabled={syncing || refreshing}
                  onPress={handleSyncNow}
                  activeOpacity={0.75}
                  style={styles.settingActionPill}
                >
                  {syncing || refreshing ? (
                    <ActivityIndicator size="small" color={theme.primaryText} />
                  ) : (
                    <>
                      <Ionicons name="sync" size={13} color={theme.primaryText} />
                      <Text style={styles.settingActionText}>Sync</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>

              {pendingQueue.length > 0 ? (
                <View style={styles.queueInlineBox}>
                  {pendingQueue.slice(0, 4).map((item) => (
                    <View key={item.key} style={styles.queuePreviewItem}>
                      <View style={styles.queuePreviewRow}>
                        <Ionicons
                          name={item.status === 'failed' ? 'warning' : 'time-outline'}
                          size={13}
                          color={item.status === 'failed' ? theme.dangerText : theme.warnText}
                        />
                        <Text style={styles.queuePreviewText} numberOfLines={1}>
                          {item.operation}
                        </Text>
                        <TouchableOpacity
                          onPress={() => handleRemoveQueueItem(item.key)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons name="close-circle" size={16} color={theme.mutedLight} />
                        </TouchableOpacity>
                      </View>
                      {item.lastError ? (
                        <Text style={styles.queuePreviewError} numberOfLines={1}>
                          {item.lastError}
                        </Text>
                      ) : null}
                    </View>
                  ))}
                  <TouchableOpacity onPress={handleClearQueue} style={styles.clearInlineLink}>
                    <Text style={styles.subtleDangerLinkText}>Clear stuck items</Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              <View style={styles.settingDivider} />

              {/* Theme Row */}
              <View style={styles.settingRow}>
                <View style={styles.infoIconBox}>
                  <Ionicons
                    name={themeMode === 'dark' ? 'moon-outline' : 'sunny-outline'}
                    size={16}
                    color={theme.primaryText}
                  />
                </View>
                <Text style={[styles.settingTitle, { flex: 1 }]}>Theme</Text>
                <View style={styles.inlineSegment}>
                  <TouchableOpacity
                    onPress={() => setExplicitTheme('dark')}
                    activeOpacity={0.75}
                    style={[
                      styles.inlineSegBtn,
                      themeMode === 'dark' && styles.inlineSegBtnActive,
                    ]}
                  >
                    <Ionicons
                      name="moon"
                      size={12}
                      color={themeMode === 'dark' ? theme.primaryOn : theme.muted}
                    />
                    <Text
                      style={[
                        styles.inlineSegText,
                        themeMode === 'dark' && styles.inlineSegTextActive,
                      ]}
                    >
                      Dark
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setExplicitTheme('light')}
                    activeOpacity={0.75}
                    style={[
                      styles.inlineSegBtn,
                      themeMode === 'light' && styles.inlineSegBtnActive,
                    ]}
                  >
                    <Ionicons
                      name="sunny"
                      size={12}
                      color={themeMode === 'light' ? theme.primaryOn : theme.muted}
                    />
                    <Text
                      style={[
                        styles.inlineSegText,
                        themeMode === 'light' && styles.inlineSegTextActive,
                      ]}
                    >
                      Light
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.settingDivider} />

              {/* Language Row */}
              <View style={styles.settingRow}>
                <View style={styles.infoIconBox}>
                  <Ionicons name="globe-outline" size={16} color={theme.primaryText} />
                </View>
                <Text style={[styles.settingTitle, { flex: 1 }]}>Language</Text>
                <View style={styles.inlineSegment}>
                  {LOCALE_OPTIONS.map((opt) => {
                    const active = locale === opt.code;
                    const shortLabel =
                      opt.code === 'en-IN' ? 'EN' : opt.code === 'hi-IN' ? 'हि' : 'ଓଡ଼ି';
                    return (
                      <TouchableOpacity
                        key={opt.code}
                        onPress={() => setLocale(opt.code)}
                        activeOpacity={0.75}
                        style={[
                          styles.inlineSegBtn,
                          active && styles.inlineSegBtnActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.inlineSegText,
                            active && styles.inlineSegTextActive,
                          ]}
                        >
                          {shortLabel}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>

            <TouchableOpacity
              onPress={handleLogout}
              activeOpacity={0.8}
              style={styles.dangerBtn}
            >
              <Ionicons name="log-out-outline" size={18} color={theme.dangerText} />
              <Text style={styles.dangerBtnText}>{tr('signOut', locale)}</Text>
            </TouchableOpacity>

            <Text style={styles.profileVersionFooter}>CoalFlow Field · v1.0.6</Text>
          </View>
        )}
        </Animated.View>
      </ScrollView>

      {/* Bottom Tab Bar with Safe-Area Bottom Inset */}
      <View
        style={[
          styles.tabBar,
          theme.mode === 'light' && SHADOW.tabBar,
          { paddingBottom: bottomInset },
        ]}
      >
        {tabs.map((tab) => {
          const active = currentTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() =>
                isDriver
                  ? setDriverTab(tab.key as DriverTab)
                  : setTransporterTab(tab.key as TransporterTab)
              }
              activeOpacity={0.7}
              style={styles.tabItem}
            >
              <View style={[styles.tabIconPill, active && styles.tabIconPillActive]}>
                <Ionicons
                  name={active ? tab.iconActive : tab.icon}
                  size={20}
                  color={active ? theme.primaryOn : theme.mutedLight}
                />
              </View>
              <Text
                numberOfLines={1}
                style={[styles.tabText, active && styles.tabTextActive]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Portal-themed animated feedback modal */}
      <FeedbackModal
        state={feedback}
        theme={theme}
        onClose={() => setFeedback((prev) => ({ ...prev, visible: false }))}
      />

      {/* Full-screen camera modal for optional delivery photos */}
      <CameraModal
        visible={cameraVisible}
        theme={theme}
        onClose={() => setCameraVisible(false)}
        onCapture={(uri) => setDeliveryPhotoUri(uri)}
      />

      {/* Full-screen zoomable Normal/Satellite map picker for Grievances */}
      <MapPickerModal
        visible={mapPickerVisible}
        initialLat={gpsCoords?.lat ?? 20.9517}
        initialLng={gpsCoords?.lng ?? 85.0985}
        theme={theme}
        onClose={() => setMapPickerVisible(false)}
        onConfirm={handleMapSelect}
        onRequestGps={fetchGpsCoords}
      />

      {/* Portal-themed Notifications sheet with full detail view */}
      <NotificationsModal
        visible={notifModalVisible}
        items={notifications}
        loading={notifLoading}
        markingAll={notifMarkingAll}
        theme={theme}
        onClose={() => setNotifModalVisible(false)}
        onRefresh={loadNotifications}
        onMarkRead={handleMarkNotificationRead}
        onMarkAllRead={handleMarkAllNotificationsRead}
        onOpenHref={handleOpenNotificationHref}
      />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <CoalFlowApp />
    </SafeAreaProvider>
  );
}

function createStyles(t: CoalFlowPalette) {
  return StyleSheet.create({
    bootScreen: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.canvas,
    },
    bootLogo: {
      width: 64,
      height: 64,
      borderRadius: 16,
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bootTitle: {
      marginTop: 16,
      color: t.ink,
      fontSize: 24,
      fontWeight: '800',
      letterSpacing: -0.3,
    },
    bootSub: {
      marginTop: 4,
      color: t.muted,
      fontSize: 13,
      fontWeight: '500',
    },

    root: { flex: 1, backgroundColor: t.canvas },
    body: { flex: 1 },
    section: { padding: 16, gap: 12 },

    // Production Login Screen
    authRoot: { flex: 1, backgroundColor: t.canvas },
    authScroll: {
      flexGrow: 1,
      paddingHorizontal: 20,
      justifyContent: 'space-between',
    },
    authTopBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 18,
    },
    authBrandMini: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
    },
    brandMarkSmall: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    authBrandMiniText: {
      color: t.ink,
      fontSize: 14,
      fontWeight: '800',
      letterSpacing: 1.6,
    },
    authMain: {
      flex: 1,
      justifyContent: 'center',
    },
    authHeadingBlock: {
      marginBottom: 22,
    },
    authEyebrow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      marginBottom: 8,
    },
    authEyebrowDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: t.primary,
    },
    authEyebrowText: {
      color: t.primaryText,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 1.2,
    },
    authTitle: {
      fontSize: 30,
      fontWeight: '800',
      color: t.ink,
      letterSpacing: -0.6,
    },
    authSubtitle: {
      fontSize: 14,
      lineHeight: 21,
      color: t.muted,
      marginTop: 6,
    },
    authCard: {
      backgroundColor: t.surface,
      borderRadius: t.radiusCard,
      borderWidth: 1,
      borderColor: t.border,
      overflow: 'hidden',
    },
    authCardAccent: {
      width: '100%',
      height: 2.5,
      backgroundColor: t.primary,
    },
    authCardBody: {
      padding: 20,
    },
    authLangBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginTop: 18,
      paddingHorizontal: 4,
    },
    authLangSegment: {
      flex: 1,
      flexDirection: 'row',
      backgroundColor: t.surface,
      borderRadius: t.radiusControl,
      borderWidth: 1,
      borderColor: t.border,
      padding: 3,
      gap: 3,
    },
    authLangBtn: {
      flex: 1,
      minHeight: 34,
      borderRadius: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    authLangBtnActive: {
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primaryBorder,
    },
    authLangText: {
      color: t.muted,
      fontSize: 12,
      fontWeight: '600',
    },
    authLangTextActive: {
      color: t.primaryText,
      fontWeight: '800',
    },
    authCardHeading: {
      fontSize: 19,
      fontWeight: '800',
      color: t.ink,
    },
    authCardSub: {
      fontSize: 13,
      color: t.muted,
      marginTop: 3,
      marginBottom: 6,
    },
    errorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 10,
      padding: 11,
      borderRadius: t.radiusControl,
      backgroundColor: t.dangerBg,
      borderWidth: 1,
      borderColor: t.dangerBorder,
    },
    errorBannerText: {
      flex: 1,
      color: t.dangerText,
      fontSize: 12,
      fontWeight: '700',
    },
    authLocaleSection: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      marginTop: 18,
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: t.borderSoft,
    },
    authLocaleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    authLocalePill: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: t.radiusControl,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    authLocalePillActive: {
      backgroundColor: t.primarySoft,
      borderColor: t.primaryBorder,
    },
    authLocaleText: {
      color: t.muted,
      fontSize: 12,
      fontWeight: '600',
    },
    authLocaleTextActive: {
      color: t.primaryText,
      fontWeight: '800',
    },
    authFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      marginTop: 24,
    },
    authFooterText: {
      color: t.mutedLight,
      fontSize: 12,
      fontWeight: '600',
    },

    // Header
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingBottom: 12,
      backgroundColor: t.nav,
      borderBottomWidth: 1,
      borderBottomColor: t.navBorder,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      flex: 1,
      minWidth: 0,
      paddingRight: 10,
    },
    headerTitleWrap: { flex: 1, minWidth: 0 },
    headerLogo: {
      width: 38,
      height: 38,
      borderRadius: 9,
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: t.navInk,
      letterSpacing: -0.2,
    },
    headerSub: {
      fontSize: 12,
      color: t.navMuted,
      marginTop: 1,
    },
    headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    headerWarnBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.warnBg,
      borderWidth: 1,
      borderColor: t.warnBorder,
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: t.radiusPill,
    },
    headerWarnText: { color: t.warnText, fontSize: 11, fontWeight: '800' },
    headerIconBtn: {
      width: 38,
      height: 38,
      borderRadius: t.radiusControl,
      borderWidth: 1,
      borderColor: t.navBorder,
      backgroundColor: t.navSurface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerNotifBadge: {
      position: 'absolute',
      top: -5,
      right: -5,
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      paddingHorizontal: 4,
      backgroundColor: t.primary,
      borderWidth: 2,
      borderColor: t.nav,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerNotifBadgeText: {
      color: t.primaryOn,
      fontSize: 10,
      fontWeight: '800',
      lineHeight: 12,
    },

    // Hero Card
    heroCard: {
      backgroundColor: t.heroBg,
      borderRadius: t.radiusCard,
      padding: 20,
      borderWidth: 1,
      borderColor: t.heroBorder,
    },
    heroTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    heroPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: t.primary,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 6,
    },
    heroPulseDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: t.primaryOn },
    heroPillText: {
      color: t.primaryOn,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.7,
      textTransform: 'uppercase',
    },
    heroClock: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.heroSurface,
      borderWidth: 1,
      borderColor: t.heroBorder,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 6,
    },
    heroClockText: { color: t.heroInk, fontSize: 12, fontWeight: '700' },
    heroMetric: {
      color: t.heroInk,
      fontSize: 28,
      fontWeight: '800',
      marginTop: 14,
      letterSpacing: -0.4,
    },
    heroMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
    heroMeta: { color: t.heroMuted, fontSize: 13, flex: 1 },

    // KPI Grid
    kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    kpiCard: {
      width: '48.4%',
      borderRadius: t.radiusCard,
      borderWidth: 1,
      padding: 14,
    },
    kpiTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    kpiIconWrap: {
      width: 32,
      height: 32,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    kpiValue: { fontSize: 22, fontWeight: '800', color: t.ink },
    kpiLabel: { fontSize: 12, fontWeight: '800', marginTop: 10 },

    // Quick Actions
    groupLabel: {
      fontSize: 11,
      fontWeight: '800',
      color: t.muted,
      textTransform: 'uppercase',
      letterSpacing: 0.8,
      marginTop: 4,
    },
    quickRow: { flexDirection: 'row', gap: 10 },
    quickBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: t.surface,
      borderRadius: t.radiusCard,
      borderWidth: 1,
      borderColor: t.border,
      padding: 12,
    },
    quickIcon: {
      width: 38,
      height: 38,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    quickLabel: { fontSize: 13, fontWeight: '800', color: t.ink },

    // Cards & Headings
    card: {
      backgroundColor: t.surface,
      borderRadius: t.radiusCard,
      borderWidth: 1,
      borderColor: t.border,
      padding: 16,
    },
    sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    sectionHeadingIcon: {
      width: 36,
      height: 36,
      borderRadius: 8,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sectionHeadingTitle: { fontSize: 15, fontWeight: '800', color: t.ink },
    sectionHeadingSub: { fontSize: 12, color: t.muted, marginTop: 1 },
    cardTitle: { fontSize: 15, fontWeight: '800', color: t.ink },
    cardSubMuted: { fontSize: 12, color: t.muted, marginTop: 1 },
    rowTitle: { fontSize: 14, fontWeight: '700', color: t.ink },
    rowMeta: { fontSize: 12, color: t.muted, marginTop: 4 },
    listRow: { borderTopWidth: 1, borderTopColor: t.borderSoft, paddingTop: 12, marginTop: 12 },

    // Inputs
    label: {
      fontSize: 13,
      fontWeight: '700',
      color: t.ink,
      marginTop: 14,
      marginBottom: 6,
    },
    labelInline: { fontSize: 13, fontWeight: '700', color: t.ink },
    inputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 48,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: t.radiusControl,
      paddingHorizontal: 12,
      backgroundColor: t.surfaceSubtle,
    },
    inputWrapFocused: {
      borderColor: t.primary,
      backgroundColor: t.surface,
    },
    inputInner: { flex: 1, fontSize: 15, color: t.ink, paddingVertical: 10 },
    textArea: {
      minHeight: 96,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: t.radiusControl,
      paddingHorizontal: 12,
      paddingTop: 12,
      backgroundColor: t.surfaceSubtle,
      color: t.ink,
      fontSize: 15,
      textAlignVertical: 'top',
    },

    // Chips & Pickers
    pickerGroup: { marginTop: 12 },
    pickerLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    catGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    catCard: {
      width: '48.6%',
      minHeight: 46,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      borderRadius: t.radiusControl,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surfaceSubtle,
    },
    gpsCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: t.radiusControl,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surfaceSubtle,
    },
    gpsIconWrap: {
      width: 34,
      height: 34,
      borderRadius: 8,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    gpsCoordsText: {
      fontSize: 13,
      fontWeight: '700',
      color: t.ink,
    },
    gpsSubText: {
      fontSize: 11,
      color: t.muted,
      marginTop: 1,
    },
    gpsRefreshBtn: {
      width: 36,
      height: 36,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: t.primaryBorder,
      backgroundColor: t.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    locationBtnRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 8,
    },
    locationActionBtn: {
      flex: 1,
      minHeight: 40,
      borderRadius: t.radiusControl,
      borderWidth: 1,
      borderColor: t.primaryBorder,
      backgroundColor: t.primarySoft,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    locationActionText: {
      fontSize: 12,
      fontWeight: '800',
      color: t.primaryText,
    },
    profileMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    profileOrgInline: {
      flex: 1,
      fontSize: 12,
      color: t.muted,
      fontWeight: '600',
    },
    settingsGroup: {
      backgroundColor: t.surface,
      borderRadius: t.radiusCard,
      borderWidth: 1,
      borderColor: t.border,
      overflow: 'hidden',
    },
    settingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    settingTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: t.ink,
    },
    settingSub: {
      fontSize: 12,
      color: t.muted,
      marginTop: 1,
    },
    settingDivider: {
      height: 1,
      backgroundColor: t.borderSoft,
      marginLeft: 60,
    },
    settingActionPill: {
      minHeight: 34,
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primaryBorder,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    settingActionText: {
      fontSize: 12,
      fontWeight: '800',
      color: t.primaryText,
    },
    queueInlineBox: {
      marginHorizontal: 16,
      marginBottom: 12,
      padding: 10,
      borderRadius: t.radiusControl,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.borderSoft,
      gap: 4,
    },
    clearInlineLink: {
      alignSelf: 'flex-end',
      paddingTop: 4,
    },
    inlineSegment: {
      flexDirection: 'row',
      backgroundColor: t.surfaceSubtle,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: t.border,
      padding: 2,
      gap: 2,
    },
    inlineSegBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 6,
    },
    inlineSegBtnActive: {
      backgroundColor: t.primary,
    },
    inlineSegText: {
      fontSize: 12,
      fontWeight: '700',
      color: t.muted,
    },
    inlineSegTextActive: {
      color: t.primaryOn,
      fontWeight: '800',
    },
    profileVersionFooter: {
      textAlign: 'center',
      fontSize: 12,
      color: t.mutedLight,
      fontWeight: '600',
      marginTop: 4,
    },
    photoLabel: {
      fontSize: 10,
      fontWeight: '800',
      color: t.muted,
      letterSpacing: 0.7,
      marginTop: 14,
      marginBottom: 8,
    },
    photoDropBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: 12,
      borderRadius: t.radiusControl,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: t.primaryBorder,
      backgroundColor: t.primarySoft,
    },
    photoDropIcon: {
      width: 36,
      height: 36,
      borderRadius: 8,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    photoDropTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: t.ink,
    },
    photoDropSub: {
      fontSize: 11,
      color: t.muted,
      marginTop: 1,
    },
    photoPreviewCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 10,
      borderRadius: t.radiusControl,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surfaceSubtle,
    },
    photoThumb: {
      width: 68,
      height: 68,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: t.border,
    },
    photoAttachedTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: t.ink,
    },
    photoActionRow: {
      flexDirection: 'row',
      gap: 8,
    },
    photoMiniBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 6,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primaryBorder,
    },
    photoMiniDanger: {
      backgroundColor: t.dangerBg,
      borderColor: t.dangerBorder,
    },
    photoMiniBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: t.primaryText,
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: t.radiusControl,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surfaceSubtle,
    },
    chipActive: { backgroundColor: t.primary, borderColor: t.primary },
    chipText: { fontSize: 13, fontWeight: '600', color: t.muted },
    chipTextActive: { color: t.primaryOn, fontWeight: '700' },

    // Theme Switcher (Profile)
    themeSwitchRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 12,
    },
    themeChoiceBtn: {
      flex: 1,
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      borderRadius: t.radiusControl,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surfaceSubtle,
    },
    themeChoiceBtnActive: {
      backgroundColor: t.primary,
      borderColor: t.primary,
    },
    themeChoiceText: { fontSize: 14, fontWeight: '700', color: t.muted },
    themeChoiceTextActive: { color: t.primaryOn },

    // Buttons
    primaryBtn: {
      marginTop: 18,
      minHeight: 50,
      borderRadius: t.radiusControl,
      backgroundColor: t.primary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    primaryBtnText: { color: t.primaryOn, fontWeight: '800', fontSize: 15 },
    secondaryBtn: {
      marginTop: 12,
      minHeight: 46,
      borderRadius: t.radiusControl,
      borderWidth: 1,
      borderColor: t.primaryBorder,
      backgroundColor: t.primarySoft,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    secondaryBtnText: { color: t.primaryText, fontWeight: '800', fontSize: 14 },
    dangerBtn: {
      minHeight: 50,
      borderRadius: t.radiusControl,
      borderWidth: 1,
      borderColor: t.dangerBorder,
      backgroundColor: t.dangerBg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    dangerBtnText: { color: t.dangerText, fontWeight: '800', fontSize: 15 },

    // Banners & Badges
    privacyBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 12,
      padding: 12,
      borderRadius: t.radiusControl,
      backgroundColor: t.successBg,
      borderWidth: 1,
      borderColor: t.successBorder,
    },
    privacyBannerText: { flex: 1, color: t.successText, fontSize: 12, fontWeight: '700' },
    warnBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 8,
      padding: 10,
      borderRadius: t.radiusControl,
      backgroundColor: t.warnBg,
      borderWidth: 1,
      borderColor: t.warnBorder,
    },
    warnBannerText: { flex: 1, color: t.warnText, fontSize: 12, fontWeight: '700' },
    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: t.radiusPill,
      borderWidth: 1,
    },
    statusDot: { width: 6, height: 6, borderRadius: 3 },
    statusBadgeText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },

    // Pass Ticket
    passCard: {
      backgroundColor: t.surface,
      borderRadius: t.radiusCard,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: t.border,
    },
    passHeader: { backgroundColor: t.heroBg, padding: 20 },
    passCode: { color: t.heroInk, fontSize: 24, fontWeight: '800', marginTop: 14 },
    passPlate: { color: t.heroMuted, fontSize: 14, marginTop: 4, fontWeight: '600' },
    passPerforation: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: t.surface,
      height: 20,
      overflow: 'hidden',
    },
    notchLeft: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: t.canvas,
      marginLeft: -10,
      borderWidth: 1,
      borderColor: t.border,
    },
    notchRight: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: t.canvas,
      marginRight: -10,
      borderWidth: 1,
      borderColor: t.border,
    },
    dashedLine: {
      flex: 1,
      borderTopWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: t.border,
      marginHorizontal: 8,
    },
    passBody: { alignItems: 'center', padding: 24 },
    passEmptyState: { alignItems: 'center', paddingVertical: 18, paddingHorizontal: 8 },
    qrFrame: {
      padding: 16,
      backgroundColor: '#FFFFFF',
      borderRadius: 14,
      borderWidth: 2,
      borderColor: t.border,
    },
    passHint: {
      textAlign: 'center',
      fontSize: 13,
      color: t.muted,
      marginTop: 16,
      paddingHorizontal: 12,
    },
    passMetaStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 14,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: t.radiusPill,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primaryBorder,
    },
    passMetaText: { color: t.primaryText, fontSize: 13, fontWeight: '700' },

    // Steps & Queue
    stepDivider: {
      marginTop: 18,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: t.borderSoft,
    },
    stepLabel: {
      fontSize: 11,
      fontWeight: '800',
      color: t.primaryText,
      letterSpacing: 0.7,
    },
    summaryStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primaryBorder,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: t.radiusControl,
    },
    summaryStripText: { color: t.primaryText, fontSize: 13, fontWeight: '800' },
    seqBadge: {
      backgroundColor: t.heroBg,
      borderWidth: 1,
      borderColor: t.primaryBorder,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 6,
    },
    seqBadgeText: { color: t.primary, fontSize: 12, fontWeight: '800' },
    metaList: { marginTop: 10, gap: 6 },
    metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    metaItemText: { fontSize: 13, color: t.muted },
    reasonBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 10,
      padding: 9,
      borderRadius: t.radiusControl,
      backgroundColor: t.infoBg,
      borderWidth: 1,
      borderColor: t.infoBorder,
    },
    reasonText: { flex: 1, fontSize: 12, color: t.infoText, fontWeight: '600' },

    // Trips
    tripIconWrap: {
      width: 38,
      height: 38,
      borderRadius: 8,
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    routeBox: {
      marginTop: 14,
      padding: 12,
      borderRadius: t.radiusControl,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.borderSoft,
    },
    routeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    routeDotOrigin: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: t.muted,
      marginHorizontal: 2,
    },
    routeLine: {
      width: 2,
      height: 14,
      backgroundColor: t.border,
      marginLeft: 6,
      marginVertical: 2,
    },
    routeText: { fontSize: 13, fontWeight: '700', color: t.ink },
    tonnageChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'flex-start',
      marginTop: 10,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: t.radiusPill,
      backgroundColor: t.slateBg,
      borderWidth: 1,
      borderColor: t.slateBorder,
    },
    tonnageText: { fontSize: 12, fontWeight: '700', color: t.slateText },
    podSection: {
      marginTop: 14,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: t.borderSoft,
    },

    // Profile
    profileHeader: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    avatar: {
      width: 56,
      height: 56,
      borderRadius: 12,
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: { color: t.primaryOn, fontSize: 20, fontWeight: '800' },
    profileName: { fontSize: 18, fontWeight: '800', color: t.ink },
    profileEmail: { fontSize: 13, color: t.muted, marginTop: 2, marginBottom: 6 },
    infoDivider: {
      marginTop: 14,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: t.borderSoft,
      gap: 10,
    },
    infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    infoIconBox: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    infoLabel: { fontSize: 11, fontWeight: '700', color: t.mutedLight, textTransform: 'uppercase', letterSpacing: 0.5 },
    infoText: { fontSize: 13, color: t.ink, fontWeight: '600', marginTop: 1 },
    orgKindPill: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: t.radiusPill,
      backgroundColor: t.slateBg,
      borderWidth: 1,
      borderColor: t.slateBorder,
    },
    orgKindText: { fontSize: 10, fontWeight: '800', color: t.slateText, letterSpacing: 0.4 },
    syncErrorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginHorizontal: 16,
      marginTop: 14,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: t.radiusControl,
      backgroundColor: t.warnBg,
      borderWidth: 1,
      borderColor: t.warnBorder,
    },
    syncErrorText: { flex: 1, fontSize: 12, fontWeight: '700', color: t.warnText },
    queuePreviewList: {
      marginTop: 12,
      gap: 6,
      padding: 10,
      borderRadius: t.radiusControl,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.borderSoft,
    },
    queuePreviewItem: {
      gap: 3,
      paddingVertical: 4,
      borderBottomWidth: 1,
      borderBottomColor: t.borderSoft,
    },
    queuePreviewRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    queuePreviewText: { flex: 1, fontSize: 12, fontWeight: '600', color: t.ink },
    queuePreviewStatus: { fontSize: 10, fontWeight: '800', color: t.mutedLight },
    queuePreviewError: { fontSize: 11, color: t.dangerText, paddingLeft: 22 },
    subtleDangerLink: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      marginTop: 10,
      paddingVertical: 6,
    },
    subtleDangerLinkText: { fontSize: 12, fontWeight: '700', color: t.dangerText },

    // Empty States
    emptyCard: {
      backgroundColor: t.surface,
      borderRadius: t.radiusCard,
      borderWidth: 1,
      borderColor: t.border,
      padding: 28,
      alignItems: 'center',
    },
    emptyIconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    emptyTitle: { fontSize: 16, fontWeight: '800', color: t.ink },
    emptySub: { fontSize: 13, color: t.muted, textAlign: 'center', marginTop: 4 },
    emptyInline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 10,
      padding: 10,
      borderRadius: t.radiusControl,
      backgroundColor: t.surfaceSubtle,
    },
    emptyInlineText: { fontSize: 13, color: t.mutedLight },

    // Helpers
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },

    // Bottom Tab Bar
    tabBar: {
      flexDirection: 'row',
      backgroundColor: t.nav,
      borderTopWidth: 1,
      borderTopColor: t.navBorder,
      paddingTop: 8,
      paddingHorizontal: 6,
    },
    tabItem: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    tabIconPill: {
      paddingHorizontal: 14,
      paddingVertical: 5,
      borderRadius: t.radiusPill,
      backgroundColor: 'transparent',
    },
    tabIconPillActive: {
      backgroundColor: t.primary,
    },
    tabText: { fontSize: 10, fontWeight: '700', color: t.mutedLight },
    tabTextActive: { color: t.primaryText, fontWeight: '800' },
  });
}
