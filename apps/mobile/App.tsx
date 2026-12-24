import React, { useEffect, useState, useCallback } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import {
  DEFAULT_API_URL,
  apiRequest,
  enqueueOfflineCommand,
  flushOfflineQueue,
  getApiBaseUrl,
  loadMobileUser,
  loadOfflineQueue,
  saveAuthToken,
  saveMobileUser,
  setApiBaseUrl,
  type MobileUser,
  type PendingCommand,
} from './src/lib/api';
import { LOCALE_OPTIONS, tr, type MobileLocale } from './src/i18n';
import { SHADOW, THEME, getStatusTone } from './src/theme';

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
  ticket_no?: string;
  category?: string;
  status?: string;
  district_code?: string;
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

const ROLE_PRESETS: Array<{ label: string; email: string; icon: IconName }> = [
  { label: 'Driver', email: 'driver@coalflow.demo', icon: 'car-outline' },
  { label: 'Dispatcher', email: 'dispatch@coalflow.demo', icon: 'business-outline' },
];

function formatRole(role?: string): string {
  if (!role) return 'Member';
  return role
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function StatusBadge({ label }: { label?: string | null }) {
  const tone = getStatusTone(label);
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
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
}) {
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.sectionHeadingIcon}>
        <Ionicons name={icon} size={18} color={THEME.primary} />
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
}: {
  icon: IconName;
  label: string;
  value: string | number;
  bg: string;
  border: string;
  accent: string;
}) {
  return (
    <View style={[styles.kpiCard, { backgroundColor: bg, borderColor: border }]}>
      <View style={styles.kpiTop}>
        <View style={[styles.kpiIconWrap, { backgroundColor: accent }]}>
          <Ionicons name={icon} size={16} color="#FFFFFF" />
        </View>
        <Text style={[styles.kpiValue, { color: THEME.ink }]}>{value}</Text>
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
}: {
  label: string;
  icon: IconName;
  options: Array<{ id: string; label: string }>;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <View style={styles.pickerGroup}>
      <View style={styles.pickerLabelRow}>
        <Ionicons name={icon} size={14} color={THEME.muted} />
        <Text style={styles.labelInline}>{label}</Text>
      </View>
      {options.length === 0 ? (
        <View style={styles.emptyInline}>
          <Ionicons name="information-circle-outline" size={16} color={THEME.mutedLight} />
          <Text style={styles.emptyInlineText}>No options loaded — pull down to refresh.</Text>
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
                  <Ionicons name="checkmark-circle" size={15} color="#FFFFFF" />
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
}: {
  icon: IconName;
  title: string;
  subtitle: string;
}) {
  return (
    <View style={[styles.emptyCard, SHADOW.card]}>
      <View style={styles.emptyIconCircle}>
        <Ionicons name={icon} size={26} color={THEME.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySub}>{subtitle}</Text>
    </View>
  );
}

function CoalFlowApp() {
  const insets = useSafeAreaInsets();
  const [booting, setBooting] = useState(true);
  const [locale, setLocale] = useState<MobileLocale>('en-IN');
  const [user, setUser] = useState<MobileUser | null>(null);
  const [apiUrl, setApiUrlInput] = useState(DEFAULT_API_URL);

  // Auth form
  const [email, setEmail] = useState('driver@coalflow.demo');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Navigation
  const [driverTab, setDriverTab] = useState<DriverTab>('home');
  const [transporterTab, setTransporterTab] = useState<TransporterTab>('home');

  // Data
  const [refreshing, setRefreshing] = useState(false);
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

  // Grievance form (offline-first)
  const [caseCategory, setCaseCategory] = useState<'revenue' | 'rto' | 'stoppage' | 'unclear'>(
    'rto',
  );
  const [caseDistrict, setCaseDistrict] = useState('OD-ANGUL');
  const [caseText, setCaseText] = useState('');

  // Delivery proof form (Driver)
  const [receivedTonnes, setReceivedTonnes] = useState('');
  const [proofRef, setProofRef] = useState('');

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
      const [savedUser, savedUrl, savedCmds] = await Promise.all([
        loadMobileUser(),
        getApiBaseUrl(),
        loadOfflineQueue(),
      ]);
      setUser(savedUser);
      setApiUrlInput(savedUrl);
      setPendingQueue(savedCmds);
      setBooting(false);
    })();
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    if (!user) return;
    setRefreshing(true);
    try {
      const [tripsRes, qRes, mRes, cRes] = await Promise.allSettled([
        apiRequest<{ items?: TripItem[] }>('/trips'),
        apiRequest<{ items?: QueueItem[] }>('/queue'),
        apiRequest<MasterOptions>('/master-options'),
        apiRequest<{ items?: CaseItem[] }>('/cases'),
      ]);
      if (tripsRes.status === 'fulfilled') setTrips(tripsRes.value.items ?? []);
      if (qRes.status === 'fulfilled') setQueueItems(qRes.value.items ?? []);
      if (mRes.status === 'fulfilled') setMaster(mRes.value);
      if (cRes.status === 'fulfilled') setCases(cRes.value.items ?? []);
    } finally {
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) loadWorkspaceData();
  }, [user, loadWorkspaceData]);

  async function handleLogin() {
    setAuthBusy(true);
    try {
      await setApiBaseUrl(apiUrl);
      const data = await apiRequest<{
        token?: string;
        actor?: {
          userId: string;
          displayName: string;
          email: string;
          membership: { role: string; orgId: string; orgName: string };
        };
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });

      if (data.token) {
        await saveAuthToken(data.token);
      }

      const actor = data.actor;
      const loggedUser: MobileUser = {
        userId: actor?.userId || 'local-user',
        displayName: actor?.displayName || email.split('@')[0],
        email: actor?.email || email.trim(),
        role: actor?.membership?.role || 'driver',
        orgId: actor?.membership?.orgId || '',
        orgName: actor?.membership?.orgName || 'CoalFlow Fleet',
      };
      await saveMobileUser(loggedUser);
      setUser(loggedUser);
    } catch (e) {
      Alert.alert('Sign in failed', e instanceof Error ? e.message : 'Unable to reach API.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    await saveAuthToken(null);
    await saveMobileUser(null);
    setUser(null);
    setTrips([]);
    setQueueItems([]);
    setCases([]);
  }

  async function handleSyncNow() {
    setSyncing(true);
    try {
      const res = await flushOfflineQueue();
      setPendingQueue(res.remaining);
      Alert.alert(
        'Sync complete',
        `Sent ${res.sent} item(s). ${res.remaining.length} remaining in offline queue.`,
      );
      await loadWorkspaceData();
    } finally {
      setSyncing(false);
    }
  }

  async function submitGrievance() {
    if (!caseText.trim()) {
      Alert.alert('Required', 'Please enter a short description of the incident.');
      return;
    }
    const payload = {
      category: caseCategory,
      districtCode: caseDistrict.trim(),
      narrative: caseText.trim(),
      tripId: trips[0]?.id || undefined,
    };
    const key = `grv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    try {
      await apiRequest('/cases', {
        method: 'POST',
        headers: { 'Idempotency-Key': key },
        body: JSON.stringify(payload),
      });
      setCaseText('');
      await loadWorkspaceData();
      Alert.alert('Submitted', 'Your private grievance ticket has been created.');
    } catch {
      const next = await enqueueOfflineCommand({
        key,
        operation: 'grievance.create',
        endpoint: '/cases',
        method: 'POST',
        body: payload,
      });
      setPendingQueue(next);
      setCaseText('');
      Alert.alert('Saved offline', `${tr('syncPending', locale)}. Tap Sync Now when online.`);
    }
  }

  async function submitDeliveryProof(tripId: string) {
    const receivedKg = Math.round(Number(receivedTonnes) * 1000);
    if (!Number.isInteger(receivedKg) || receivedKg <= 0) {
      Alert.alert('Invalid quantity', 'Enter a positive received quantity in tonnes.');
      return;
    }
    const payload = {
      receivedKg: String(receivedKg),
      proofRef: proofRef.trim() || `POD-${Date.now()}`,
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
      await loadWorkspaceData();
      Alert.alert('Delivery submitted', 'Receiver confirmation is now pending.');
    } catch {
      const next = await enqueueOfflineCommand({
        key,
        operation: 'delivery.arrival',
        endpoint: `/trips/${tripId}/arrival`,
        method: 'POST',
        body: payload,
      });
      setPendingQueue(next);
      Alert.alert('Saved offline', 'Delivery proof queued. Tap Sync Now when online.');
    }
  }

  async function submitCheckIn() {
    const dests = [dest1, dest2, dest3];
    if (!poolId || !pointId || !vehicleId || !driverId) {
      Alert.alert('Missing fields', 'Select Pool, Reporting Point, Vehicle, and Driver.');
      return;
    }
    if (dests.some((d) => !d) || new Set(dests).size !== 3) {
      Alert.alert('Invalid destinations', 'Select 3 distinct destination preferences.');
      return;
    }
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
      Alert.alert('Checked in', `Assigned immutable FIFO position #${res.seq}`);
      await loadWorkspaceData();
      setTransporterTab('queue');
    } catch (e) {
      Alert.alert('Check-in failed', e instanceof Error ? e.message : 'Unable to check in.');
    }
  }

  if (booting) {
    return (
      <View style={[styles.bootScreen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <StatusBar style="light" />
        <View style={styles.bootLogo}>
          <Ionicons name="layers" size={32} color="#FFFFFF" />
        </View>
        <Text style={styles.bootTitle}>CoalFlow Field</Text>
        <Text style={styles.bootSub}>Coal Dispatch & Fleet Operations</Text>
        <ActivityIndicator size="small" color={THEME.primaryBright} style={{ marginTop: 24 }} />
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

  // ===================== AUTH / LOGIN PAGE =====================
  if (!user) {
    return (
      <View style={styles.authRoot}>
        <StatusBar style="light" />
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={[
              styles.authScroll,
              { paddingBottom: Math.max(insets.bottom + 24, 32) },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            {/* Solid Dark-Slate Brand Header */}
            <View style={[styles.authHero, { paddingTop: Math.max(insets.top + 20, 44) }]}>
              <View style={styles.authHeroTop}>
                <View style={styles.authHeroBadge}>
                  <Ionicons name="shield-checkmark" size={12} color="#FFFFFF" />
                  <Text style={styles.authHeroBadgeText}>COALFLOW FIELD</Text>
                </View>
                <Text style={styles.authVersionPill}>v1.0.2</Text>
              </View>

              <View style={styles.authBrandRow}>
                <View style={styles.brandMark}>
                  <Ionicons name="layers" size={28} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.authTitle}>{tr('appTitle', locale)}</Text>
                  <Text style={styles.authSubtitle}>{tr('signInSubtitle', locale)}</Text>
                </View>
              </View>

              {/* Solid Language Switcher Bar */}
              <View style={styles.authLocaleBar}>
                <Ionicons name="globe-outline" size={15} color={THEME.navTextSubtle} />
                {LOCALE_OPTIONS.map((opt) => {
                  const active = locale === opt.code;
                  return (
                    <TouchableOpacity
                      key={opt.code}
                      onPress={() => setLocale(opt.code)}
                      activeOpacity={0.75}
                      style={[styles.authLocalePill, active && styles.authLocalePillActive]}
                    >
                      <Text
                        style={[
                          styles.authLocaleText,
                          active && styles.authLocaleTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Solid White Login Card */}
            <View style={[styles.authCard, SHADOW.elevated]}>
              <Text style={styles.authCardHeading}>Sign in to continue</Text>
              <Text style={styles.authCardSub}>
                Access live dispatch, FIFO queue, QR gate passes, and grievances
              </Text>

              {/* Quick Role Preset Selector */}
              <View style={styles.rolePresetRow}>
                {ROLE_PRESETS.map((preset) => {
                  const active = email.trim().toLowerCase() === preset.email;
                  return (
                    <TouchableOpacity
                      key={preset.email}
                      onPress={() => setEmail(preset.email)}
                      activeOpacity={0.75}
                      style={[styles.rolePresetBtn, active && styles.rolePresetBtnActive]}
                    >
                      <Ionicons
                        name={preset.icon}
                        size={15}
                        color={active ? '#FFFFFF' : THEME.muted}
                      />
                      <Text
                        style={[
                          styles.rolePresetText,
                          active && styles.rolePresetTextActive,
                        ]}
                      >
                        {preset.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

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
                  color={focusedField === 'email' ? THEME.primary : THEME.mutedLight}
                />
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  onFocus={() => setFocusedField('email')}
                  onBlur={() => setFocusedField(null)}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="driver@coalflow.demo"
                  placeholderTextColor={THEME.mutedLight}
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
                  color={focusedField === 'password' ? THEME.primary : THEME.mutedLight}
                />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField(null)}
                  secureTextEntry={!showPassword}
                  placeholder="Enter password"
                  placeholderTextColor={THEME.mutedLight}
                  style={styles.inputInner}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((v) => !v)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={19}
                    color={THEME.mutedLight}
                  />
                </TouchableOpacity>
              </View>

              {/* Collapsible Server URL */}
              <TouchableOpacity
                onPress={() => setShowServerConfig((v) => !v)}
                style={styles.serverToggle}
                activeOpacity={0.7}
              >
                <Ionicons name="server-outline" size={15} color={THEME.primary} />
                <Text style={styles.serverToggleText}>API Server URL</Text>
                <Ionicons
                  name={showServerConfig ? 'chevron-up' : 'chevron-down'}
                  size={15}
                  color={THEME.primary}
                />
              </TouchableOpacity>

              {showServerConfig && (
                <View
                  style={[
                    styles.inputWrap,
                    focusedField === 'url' && styles.inputWrapFocused,
                  ]}
                >
                  <Ionicons name="link-outline" size={18} color={THEME.mutedLight} />
                  <TextInput
                    value={apiUrl}
                    onChangeText={setApiUrlInput}
                    onFocus={() => setFocusedField('url')}
                    onBlur={() => setFocusedField(null)}
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder="https://coal-frontend-pugarch.vercel.app/api/v1"
                    placeholderTextColor={THEME.mutedLight}
                    style={styles.inputInner}
                  />
                </View>
              )}

              <TouchableOpacity
                disabled={authBusy}
                onPress={handleLogin}
                activeOpacity={0.85}
                style={[styles.primaryBtn, authBusy && { opacity: 0.75 }]}
              >
                {authBusy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.primaryBtnText}>{tr('signIn', locale)}</Text>
                    <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>

              <View style={styles.authServerPill}>
                <Ionicons name="cloud-done" size={13} color={THEME.primary} />
                <Text style={styles.authServerText} numberOfLines={1}>
                  {apiUrl.replace(/^https?:\/\//, '')}
                </Text>
              </View>
            </View>

            {/* Bottom Security Strip */}
            <View style={styles.authTrustRow}>
              <Ionicons name="shield-checkmark-outline" size={15} color={THEME.muted} />
              <Text style={styles.authTrustText}>
                Encrypted session · Offline-ready queue sync
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    );
  }

  // ===================== MAIN APP =====================
  const activeTrip = trips[0];
  const displayName = user.displayName || user.email.split('@')[0];
  const formattedRole = formatRole(user.role);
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
      <StatusBar style="light" />

      {/* Solid Dark-Slate Safe-Area Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 10, 16) }]}>
        <View style={styles.headerLeft}>
          <View style={styles.headerLogo}>
            <Ionicons name="layers" size={19} color="#FFFFFF" />
          </View>
          <View>
            <Text style={styles.headerTitle}>{tabTitleMap[currentTab] || tr('appTitle', locale)}</Text>
            <Text style={styles.headerSub}>
              {displayName} · {formattedRole}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          {pendingQueue.length > 0 && (
            <View style={styles.headerWarnBadge}>
              <Ionicons name="cloud-offline" size={12} color={THEME.warnText} />
              <Text style={styles.headerWarnText}>{pendingQueue.length}</Text>
            </View>
          )}
          <TouchableOpacity
            onPress={loadWorkspaceData}
            style={styles.headerIconBtn}
            activeOpacity={0.75}
          >
            <Ionicons
              name={refreshing ? 'sync' : 'refresh'}
              size={18}
              color="#FFFFFF"
            />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.body}
        contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={loadWorkspaceData}
            tintColor={THEME.primary}
            colors={[THEME.primary]}
          />
        }
      >
        {/* =================== HOME TAB =================== */}
        {currentTab === 'home' && (
          <View style={styles.section}>
            {/* Solid Dark-Slate Hero Card */}
            <View style={[styles.heroCard, SHADOW.elevated]}>
              <View style={styles.heroTopRow}>
                <View style={styles.heroPill}>
                  <View style={styles.heroPulseDot} />
                  <Text style={styles.heroPillText}>
                    {isDriver ? tr('nextPickup', locale) : 'LIVE FIFO POOL'}
                  </Text>
                </View>
                {isDriver && (
                  <View style={styles.heroClock}>
                    <Ionicons name="time-outline" size={13} color="#6EE7B7" />
                    <Text style={styles.heroClockText}>{countdownText}</Text>
                  </View>
                )}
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
                  color={THEME.primaryBright}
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

            {/* Solid Semantic KPI Grid */}
            <View style={styles.kpiGrid}>
              <KpiCard
                icon="navigate"
                label="Trips"
                value={trips.length}
                bg={THEME.successBg}
                border={THEME.successBorder}
                accent={THEME.successText}
              />
              {isDriver ? (
                <KpiCard
                  icon="shield-checkmark"
                  label="Grievances"
                  value={cases.length}
                  bg={THEME.infoBg}
                  border={THEME.infoBorder}
                  accent={THEME.infoText}
                />
              ) : (
                <KpiCard
                  icon="list"
                  label="In Queue"
                  value={queueItems.length}
                  bg={THEME.infoBg}
                  border={THEME.infoBorder}
                  accent={THEME.infoText}
                />
              )}
              <KpiCard
                icon={pendingQueue.length > 0 ? 'cloud-upload' : 'cloud-done'}
                label="Pending Sync"
                value={pendingQueue.length}
                bg={pendingQueue.length > 0 ? THEME.warnBg : THEME.slateBg}
                border={pendingQueue.length > 0 ? THEME.warnBorder : THEME.slateBorder}
                accent={pendingQueue.length > 0 ? THEME.warnText : THEME.slateText}
              />
              <KpiCard
                icon={isDriver ? 'time' : 'bus'}
                label={isDriver ? 'Window' : 'Vehicles'}
                value={isDriver ? countdownText : master.vehicles.length}
                bg={THEME.slateBg}
                border={THEME.slateBorder}
                accent={THEME.slateText}
              />
            </View>

            {/* Quick Actions */}
            <Text style={styles.groupLabel}>Quick Actions</Text>
            <View style={styles.quickRow}>
              {isDriver ? (
                <>
                  <TouchableOpacity
                    style={[styles.quickBtn, SHADOW.card]}
                    onPress={() => setDriverTab('pass')}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.quickIcon, { backgroundColor: THEME.primary }]}>
                      <Ionicons name="qr-code" size={19} color="#FFFFFF" />
                    </View>
                    <Text style={styles.quickLabel}>QR Pass</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.quickBtn, SHADOW.card]}
                    onPress={() => setDriverTab('grievances')}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.quickIcon, { backgroundColor: THEME.infoText }]}>
                      <Ionicons name="shield-checkmark" size={19} color="#FFFFFF" />
                    </View>
                    <Text style={styles.quickLabel}>Grievance</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <TouchableOpacity
                    style={[styles.quickBtn, SHADOW.card]}
                    onPress={() => setTransporterTab('checkin')}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.quickIcon, { backgroundColor: THEME.primary }]}>
                      <Ionicons name="add-circle" size={19} color="#FFFFFF" />
                    </View>
                    <Text style={styles.quickLabel}>FIFO Check-In</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.quickBtn, SHADOW.card]}
                    onPress={() => setTransporterTab('queue')}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.quickIcon, { backgroundColor: THEME.infoText }]}>
                      <Ionicons name="list" size={19} color="#FFFFFF" />
                    </View>
                    <Text style={styles.quickLabel}>Queue Monitor</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>

            {/* Offline Sync Queue Card */}
            <View style={[styles.card, SHADOW.card]}>
              <SectionHeading
                icon={pendingQueue.length > 0 ? 'cloud-offline' : 'cloud-done'}
                title="Offline Sync Queue"
                subtitle={
                  pendingQueue.length === 0
                    ? tr('offlineBadge', locale)
                    : `${pendingQueue.length} item(s) — ${tr('syncPending', locale)}`
                }
              />
              <TouchableOpacity
                disabled={syncing}
                onPress={handleSyncNow}
                activeOpacity={0.8}
                style={styles.secondaryBtn}
              >
                {syncing ? (
                  <ActivityIndicator size="small" color={THEME.primary} />
                ) : (
                  <>
                    <Ionicons name="sync" size={16} color={THEME.primary} />
                    <Text style={styles.secondaryBtnText}>{tr('syncNow', locale)}</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* =================== QR PASS TAB (Driver) =================== */}
        {isDriver && driverTab === 'pass' && (
          <View style={styles.section}>
            <View style={[styles.passCard, SHADOW.elevated]}>
              <View style={styles.passHeader}>
                <View style={styles.rowBetween}>
                  <View style={styles.heroPill}>
                    <Ionicons name="shield-checkmark" size={12} color="#FFFFFF" />
                    <Text style={styles.heroPillText}>DIGITAL GATE PASS</Text>
                  </View>
                  <View style={styles.heroClock}>
                    <Ionicons name="time-outline" size={13} color="#6EE7B7" />
                    <Text style={styles.heroClockText}>{countdownText}</Text>
                  </View>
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
                <View style={styles.qrFrame}>
                  <QRCode
                    value={activeTrip?.pass_token || activeTrip?.code || 'NO-ACTIVE-TRIP'}
                    size={196}
                    color={THEME.ink}
                    backgroundColor="#FFFFFF"
                  />
                </View>
                <Text style={styles.passHint}>
                  Present this QR pass at the mine reporting gate for verification.
                </Text>
                {activeTrip && (
                  <View style={styles.passMetaStrip}>
                    <Ionicons name="location" size={15} color={THEME.primary} />
                    <Text style={styles.passMetaText}>
                      {activeTrip.site_name || 'Mine'} → {activeTrip.destination_name || 'Plant'}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        )}

        {/* =================== GRIEVANCES TAB (Driver) =================== */}
        {isDriver && driverTab === 'grievances' && (
          <View style={styles.section}>
            <View style={[styles.card, SHADOW.card]}>
              <SectionHeading
                icon="shield-checkmark"
                title={tr('raiseGrievance', locale)}
                subtitle="Offline-capable & encrypted private ticket"
              />

              <View style={styles.privacyBanner}>
                <Ionicons name="lock-closed" size={15} color={THEME.successText} />
                <Text style={styles.privacyBannerText}>{tr('grievancePrivacy', locale)}</Text>
              </View>

              <Text style={styles.label}>Category</Text>
              <View style={styles.chipWrap}>
                {GRIEVANCE_CATEGORIES.map((cat) => {
                  const active = caseCategory === cat.key;
                  return (
                    <TouchableOpacity
                      key={cat.key}
                      onPress={() => setCaseCategory(cat.key)}
                      activeOpacity={0.75}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Ionicons
                        name={cat.icon}
                        size={15}
                        color={active ? '#FFFFFF' : THEME.muted}
                      />
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {cat.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>District code</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="map-outline" size={17} color={THEME.mutedLight} />
                <TextInput
                  value={caseDistrict}
                  onChangeText={setCaseDistrict}
                  placeholder="OD-ANGUL"
                  placeholderTextColor={THEME.mutedLight}
                  style={styles.inputInner}
                />
              </View>

              <Text style={styles.label}>Incident description</Text>
              <TextInput
                value={caseText}
                onChangeText={setCaseText}
                multiline
                numberOfLines={4}
                placeholder="Describe what happened..."
                placeholderTextColor={THEME.mutedLight}
                style={styles.textArea}
              />

              <TouchableOpacity
                onPress={submitGrievance}
                activeOpacity={0.85}
                style={styles.primaryBtn}
              >
                <Ionicons name="paper-plane" size={17} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>{tr('submitGrievance', locale)}</Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.card, SHADOW.card]}>
              <SectionHeading
                icon="document-text"
                title={`My Grievance History (${cases.length})`}
              />
              {cases.length === 0 ? (
                <View style={styles.emptyInline}>
                  <Ionicons name="file-tray-outline" size={18} color={THEME.mutedLight} />
                  <Text style={styles.emptyInlineText}>No submitted tickets yet.</Text>
                </View>
              ) : (
                cases.map((c) => (
                  <View key={c.id} style={styles.listRow}>
                    <View style={styles.rowBetween}>
                      <View style={styles.inlineRow}>
                        <Ionicons name="ticket" size={16} color={THEME.primary} />
                        <Text style={styles.rowTitle}>{c.ticket_no || c.id.slice(0, 8)}</Text>
                      </View>
                      <StatusBadge label={c.status || 'received'} />
                    </View>
                    <Text style={styles.rowMeta}>
                      {(c.category || 'unclear').toUpperCase()} · {c.district_code || '—'}
                    </Text>
                  </View>
                ))
              )}
            </View>
          </View>
        )}

        {/* =================== FIFO CHECK-IN TAB (Transporter) =================== */}
        {!isDriver && transporterTab === 'checkin' && (
          <View style={styles.section}>
            <View style={[styles.card, SHADOW.card]}>
              <SectionHeading
                icon="add-circle"
                title={tr('fifoCheckIn', locale)}
                subtitle="Select verified fleet records and 3 distinct destinations."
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
              />
              <PickerGroup
                label="Reporting Point"
                icon="location-outline"
                options={filteredPoints.map((p) => ({ id: p.id, label: p.name }))}
                selectedId={pointId}
                onSelect={setPointId}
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
              />
              <PickerGroup
                label="Driver"
                icon="person-outline"
                options={master.drivers.map((d) => ({ id: d.id, label: d.name }))}
                selectedId={driverId}
                onSelect={setDriverId}
              />

              <View style={styles.stepDivider}>
                <Text style={styles.stepLabel}>3. RANKED DESTINATIONS (3 DISTINCT)</Text>
              </View>
              {hasDuplicateDest && (
                <View style={styles.warnBanner}>
                  <Ionicons name="warning" size={15} color={THEME.warnText} />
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
              />
              <PickerGroup
                label="Preference 2"
                icon="flag-outline"
                options={master.destinations.map((d) => ({ id: d.id, label: d.name }))}
                selectedId={dest2}
                onSelect={setDest2}
              />
              <PickerGroup
                label="Preference 3"
                icon="flag-outline"
                options={master.destinations.map((d) => ({ id: d.id, label: d.name }))}
                selectedId={dest3}
                onSelect={setDest3}
              />

              <TouchableOpacity
                onPress={submitCheckIn}
                activeOpacity={0.85}
                style={styles.primaryBtn}
              >
                <Ionicons name="add-circle" size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>{tr('submitCheckIn', locale)}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* =================== QUEUE MONITOR TAB (Transporter) =================== */}
        {!isDriver && transporterTab === 'queue' && (
          <View style={styles.section}>
            <View style={styles.summaryStrip}>
              <Ionicons name="layers" size={16} color={THEME.primary} />
              <Text style={styles.summaryStripText}>
                {queueItems.length} truck(s) in immutable FIFO queue
              </Text>
            </View>

            {queueItems.length === 0 ? (
              <EmptyState
                icon="file-tray-outline"
                title="Queue is empty"
                subtitle="No trucks are currently waiting in the FIFO queue. Check in a vehicle from the Check-In tab."
              />
            ) : (
              queueItems.map((q) => (
                <View key={q.id} style={[styles.card, SHADOW.card]}>
                  <View style={styles.rowBetween}>
                    <View style={styles.inlineRow}>
                      <View style={styles.seqBadge}>
                        <Text style={styles.seqBadgeText}>#{q.seq}</Text>
                      </View>
                      <Text style={styles.cardTitle}>{q.plate_no}</Text>
                    </View>
                    <StatusBadge label={q.status} />
                  </View>

                  <View style={styles.metaList}>
                    <View style={styles.metaItem}>
                      <Ionicons name="person" size={14} color={THEME.mutedLight} />
                      <Text style={styles.metaItemText}>{q.driver_name}</Text>
                    </View>
                    <View style={styles.metaItem}>
                      <Ionicons name="location" size={14} color={THEME.mutedLight} />
                      <Text style={styles.metaItemText}>{q.point_name}</Text>
                    </View>
                  </View>

                  {q.last_match_reason ? (
                    <View style={styles.reasonBox}>
                      <Ionicons name="information-circle" size={14} color={THEME.infoText} />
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
              />
            ) : (
              trips.map((t) => (
                <View key={t.id} style={[styles.card, SHADOW.card]}>
                  <View style={styles.rowBetween}>
                    <View style={styles.inlineRow}>
                      <View style={styles.tripIconWrap}>
                        <Ionicons name="cube" size={18} color="#FFFFFF" />
                      </View>
                      <View>
                        <Text style={styles.cardTitle}>{t.code}</Text>
                        <Text style={styles.cardSubMuted}>{t.plate_no || '—'}</Text>
                      </View>
                    </View>
                    <StatusBadge label={t.state || 'assigned'} />
                  </View>

                  <View style={styles.routeBox}>
                    <View style={styles.routeRow}>
                      <View style={styles.routeDotOrigin} />
                      <Text style={styles.routeText}>{t.site_name || 'Mine'}</Text>
                    </View>
                    <View style={styles.routeLine} />
                    <View style={styles.routeRow}>
                      <Ionicons name="location" size={14} color={THEME.primary} />
                      <Text style={styles.routeText}>{t.destination_name || 'Plant'}</Text>
                    </View>
                  </View>

                  {t.planned_kg && (
                    <View style={styles.tonnageChip}>
                      <Ionicons name="scale" size={14} color={THEME.slateText} />
                      <Text style={styles.tonnageText}>
                        Planned: {(Number(t.planned_kg) / 1000).toFixed(3)} t
                      </Text>
                    </View>
                  )}

                  {isDriver && (
                    <View style={styles.podSection}>
                      <Text style={styles.stepLabel}>SUBMIT DELIVERY PROOF</Text>
                      <View style={[styles.inputWrap, { marginTop: 8 }]}>
                        <Ionicons name="scale-outline" size={17} color={THEME.mutedLight} />
                        <TextInput
                          value={receivedTonnes}
                          onChangeText={setReceivedTonnes}
                          keyboardType="decimal-pad"
                          placeholder="Received tonnes (e.g. 24.5)"
                          placeholderTextColor={THEME.mutedLight}
                          style={styles.inputInner}
                        />
                      </View>
                      <View style={[styles.inputWrap, { marginTop: 8 }]}>
                        <Ionicons name="receipt-outline" size={17} color={THEME.mutedLight} />
                        <TextInput
                          value={proofRef}
                          onChangeText={setProofRef}
                          placeholder="Receipt / POD number"
                          placeholderTextColor={THEME.mutedLight}
                          style={styles.inputInner}
                        />
                      </View>
                      <TouchableOpacity
                        onPress={() => submitDeliveryProof(t.id)}
                        activeOpacity={0.8}
                        style={styles.secondaryBtn}
                      >
                        <Ionicons name="checkmark-done" size={17} color={THEME.primary} />
                        <Text style={styles.secondaryBtnText}>Send Delivery Proof</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ))
            )}
          </View>
        )}

        {/* =================== PROFILE TAB =================== */}
        {currentTab === 'profile' && (
          <View style={styles.section}>
            <View style={[styles.card, SHADOW.card]}>
              <View style={styles.profileHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{initials}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.profileName}>{displayName}</Text>
                  <Text style={styles.profileEmail}>{user.email}</Text>
                  <View style={styles.inlineRow}>
                    <StatusBadge label={formattedRole} />
                  </View>
                </View>
              </View>

              <View style={styles.infoDivider}>
                <View style={styles.infoRow}>
                  <Ionicons name="business" size={16} color={THEME.primary} />
                  <Text style={styles.infoText}>{user.orgName}</Text>
                </View>
                <View style={styles.infoRow}>
                  <Ionicons name="server" size={16} color={THEME.primary} />
                  <Text style={styles.infoText} numberOfLines={1}>
                    {apiUrl.replace(/^https?:\/\//, '')}
                  </Text>
                </View>
              </View>
            </View>

            <View style={[styles.card, SHADOW.card]}>
              <SectionHeading
                icon="globe"
                title="Language"
                subtitle="Switch app language anytime"
              />
              <View style={[styles.chipWrap, { marginTop: 12 }]}>
                {LOCALE_OPTIONS.map((opt) => {
                  const active = locale === opt.code;
                  return (
                    <TouchableOpacity
                      key={opt.code}
                      onPress={() => setLocale(opt.code)}
                      activeOpacity={0.75}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      {active && (
                        <Ionicons name="checkmark-circle" size={15} color="#FFFFFF" />
                      )}
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <TouchableOpacity
              onPress={handleLogout}
              activeOpacity={0.8}
              style={styles.dangerBtn}
            >
              <Ionicons name="log-out-outline" size={18} color={THEME.dangerText} />
              <Text style={styles.dangerBtnText}>{tr('signOut', locale)}</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Solid Modern Bottom Tab Bar with Safe-Area Bottom Inset */}
      <View
        style={[
          styles.tabBar,
          SHADOW.tabBar,
          { paddingBottom: Math.max(insets.bottom, 10) },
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
                  color={active ? '#FFFFFF' : THEME.mutedLight}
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
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <CoalFlowApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  // Boot Screen
  bootScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.nav,
  },
  bootLogo: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bootTitle: {
    marginTop: 16,
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  bootSub: {
    marginTop: 4,
    color: THEME.navTextSubtle,
    fontSize: 13,
    fontWeight: '500',
  },

  // Base Layout
  root: { flex: 1, backgroundColor: THEME.canvas },
  body: { flex: 1 },
  section: { padding: 16, gap: 12 },

  // Auth / Login Screen
  authRoot: { flex: 1, backgroundColor: THEME.canvas },
  authScroll: { flexGrow: 1, backgroundColor: THEME.canvas },
  authHero: {
    backgroundColor: THEME.nav,
    paddingBottom: 56,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  authHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  authHeroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.primary,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radiusPill,
  },
  authHeroBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  authVersionPill: {
    color: THEME.navTextMuted,
    fontSize: 11,
    fontWeight: '700',
    backgroundColor: THEME.navSurface,
    borderWidth: 1,
    borderColor: THEME.navBorder,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: THEME.radiusPill,
  },
  authBrandRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  brandMark: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authTitle: { fontSize: 27, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.4 },
  authSubtitle: { fontSize: 13, color: THEME.navTextMuted, marginTop: 2 },
  authLocaleBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 22,
  },
  authLocalePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.radiusPill,
    backgroundColor: THEME.navSurface,
    borderWidth: 1,
    borderColor: THEME.navBorder,
  },
  authLocalePillActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primaryBright,
  },
  authLocaleText: { color: THEME.navTextMuted, fontSize: 12, fontWeight: '600' },
  authLocaleTextActive: { color: '#FFFFFF', fontWeight: '700' },
  authCard: {
    backgroundColor: THEME.surface,
    marginHorizontal: 16,
    marginTop: -32,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 20,
  },
  authCardHeading: { fontSize: 20, fontWeight: '800', color: THEME.ink },
  authCardSub: { fontSize: 13, color: THEME.muted, marginTop: 4, marginBottom: 14 },
  rolePresetRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 4,
  },
  rolePresetBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: THEME.radiusControl,
    backgroundColor: THEME.canvas,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  rolePresetBtnActive: {
    backgroundColor: THEME.nav,
    borderColor: THEME.nav,
  },
  rolePresetText: { fontSize: 13, fontWeight: '700', color: THEME.muted },
  rolePresetTextActive: { color: '#FFFFFF' },
  serverToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
    marginBottom: 8,
    alignSelf: 'flex-start',
  },
  serverToggleText: { fontSize: 13, fontWeight: '700', color: THEME.primary },
  authServerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: THEME.radiusPill,
    backgroundColor: THEME.primaryTint,
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
  },
  authServerText: { fontSize: 11, fontWeight: '700', color: THEME.primaryHover },
  authTrustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
  },
  authTrustText: { fontSize: 12, fontWeight: '600', color: THEME.muted },

  // Solid Dark-Slate Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: THEME.nav,
    borderBottomWidth: 1,
    borderBottomColor: THEME.navBorder,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 },
  headerLogo: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.2 },
  headerSub: { fontSize: 12, color: THEME.navTextMuted, marginTop: 1 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerWarnBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.warnBg,
    borderWidth: 1,
    borderColor: THEME.warnBorder,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: THEME.radiusPill,
  },
  headerWarnText: { color: THEME.warnText, fontSize: 11, fontWeight: '800' },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: THEME.navBorder,
    backgroundColor: THEME.navSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Hero Card (Solid)
  heroCard: {
    backgroundColor: THEME.nav,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: THEME.navBorder,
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
    backgroundColor: THEME.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radiusPill,
  },
  heroPulseDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#6EE7B7' },
  heroPillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  heroClock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.navSurface,
    borderWidth: 1,
    borderColor: THEME.navBorder,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: THEME.radiusPill,
  },
  heroClockText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  heroMetric: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    marginTop: 14,
    letterSpacing: -0.4,
  },
  heroMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  heroMeta: { color: THEME.navTextMuted, fontSize: 13, flex: 1 },

  // Solid Semantic KPI Grid
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '48.4%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  kpiTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kpiIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: { fontSize: 22, fontWeight: '800' },
  kpiLabel: { fontSize: 12, fontWeight: '800', marginTop: 10 },

  // Quick Actions
  groupLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginTop: 4,
  },
  quickRow: { flexDirection: 'row', gap: 10 },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: THEME.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 12,
  },
  quickIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: { fontSize: 13, fontWeight: '800', color: THEME.ink },

  // Cards & Section Headings
  card: {
    backgroundColor: THEME.surface,
    borderRadius: THEME.radiusCard,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 16,
  },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sectionHeadingIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: THEME.primarySoft,
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeadingTitle: { fontSize: 15, fontWeight: '800', color: THEME.ink },
  sectionHeadingSub: { fontSize: 12, color: THEME.muted, marginTop: 1 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: THEME.ink },
  cardSubMuted: { fontSize: 12, color: THEME.muted, marginTop: 1 },
  rowTitle: { fontSize: 14, fontWeight: '700', color: THEME.ink },
  rowMeta: { fontSize: 12, color: THEME.muted, marginTop: 4 },
  listRow: { borderTopWidth: 1, borderTopColor: THEME.borderSoft, paddingTop: 12, marginTop: 12 },

  // Inputs
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.ink,
    marginTop: 14,
    marginBottom: 6,
  },
  labelInline: { fontSize: 13, fontWeight: '700', color: THEME.ink },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: THEME.radiusControl,
    paddingHorizontal: 12,
    backgroundColor: THEME.surfaceSubtle,
  },
  inputWrapFocused: {
    borderColor: THEME.primary,
    backgroundColor: THEME.surface,
  },
  inputInner: { flex: 1, fontSize: 15, color: THEME.ink, paddingVertical: 10 },
  textArea: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: THEME.radiusControl,
    paddingHorizontal: 12,
    paddingTop: 12,
    backgroundColor: THEME.surfaceSubtle,
    color: THEME.ink,
    fontSize: 15,
    textAlignVertical: 'top',
  },

  // Solid Chips & Pickers
  pickerGroup: { marginTop: 12 },
  pickerLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: THEME.radiusControl,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surfaceSubtle,
  },
  chipActive: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: THEME.muted },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },

  // Solid Buttons
  primaryBtn: {
    marginTop: 18,
    minHeight: 50,
    borderRadius: THEME.radiusControl,
    backgroundColor: THEME.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  secondaryBtn: {
    marginTop: 12,
    minHeight: 46,
    borderRadius: THEME.radiusControl,
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
    backgroundColor: THEME.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: { color: THEME.successText, fontWeight: '800', fontSize: 14 },
  dangerBtn: {
    minHeight: 50,
    borderRadius: THEME.radiusControl,
    borderWidth: 1,
    borderColor: THEME.dangerBorder,
    backgroundColor: THEME.dangerBg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dangerBtnText: { color: THEME.dangerText, fontWeight: '800', fontSize: 15 },

  // Banners & Badges
  privacyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: THEME.successBg,
    borderWidth: 1,
    borderColor: THEME.successBorder,
  },
  privacyBannerText: { flex: 1, color: THEME.successText, fontSize: 12, fontWeight: '700' },
  warnBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.warnBg,
    borderWidth: 1,
    borderColor: THEME.warnBorder,
  },
  warnBannerText: { flex: 1, color: THEME.warnText, fontSize: 12, fontWeight: '700' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: THEME.radiusPill,
    borderWidth: 1,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusBadgeText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },

  // Pass Ticket
  passCard: {
    backgroundColor: THEME.surface,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  passHeader: { backgroundColor: THEME.nav, padding: 20 },
  passCode: { color: '#FFFFFF', fontSize: 24, fontWeight: '800', marginTop: 14 },
  passPlate: { color: THEME.navTextMuted, fontSize: 14, marginTop: 4, fontWeight: '600' },
  passPerforation: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surface,
    height: 20,
    overflow: 'hidden',
  },
  notchLeft: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: THEME.canvas,
    marginLeft: -10,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  notchRight: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: THEME.canvas,
    marginRight: -10,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  dashedLine: {
    flex: 1,
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: THEME.border,
    marginHorizontal: 8,
  },
  passBody: { alignItems: 'center', padding: 24 },
  qrFrame: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: THEME.borderSoft,
  },
  passHint: {
    textAlign: 'center',
    fontSize: 13,
    color: THEME.muted,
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
    borderRadius: THEME.radiusPill,
    backgroundColor: THEME.primarySoft,
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
  },
  passMetaText: { color: THEME.successText, fontSize: 13, fontWeight: '700' },

  // Steps & Queue
  stepDivider: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: THEME.borderSoft,
  },
  stepLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.primary,
    letterSpacing: 0.7,
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.primarySoft,
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  summaryStripText: { color: THEME.successText, fontSize: 13, fontWeight: '800' },
  seqBadge: {
    backgroundColor: THEME.nav,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  seqBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  metaList: { marginTop: 10, gap: 6 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaItemText: { fontSize: 13, color: THEME.muted },
  reasonBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    padding: 9,
    borderRadius: 10,
    backgroundColor: THEME.infoBg,
    borderWidth: 1,
    borderColor: THEME.infoBorder,
  },
  reasonText: { flex: 1, fontSize: 12, color: THEME.infoText, fontWeight: '600' },

  // Trips
  tripIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeBox: {
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: THEME.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.borderSoft,
  },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  routeDotOrigin: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: THEME.nav,
    marginHorizontal: 2,
  },
  routeLine: {
    width: 2,
    height: 14,
    backgroundColor: THEME.border,
    marginLeft: 6,
    marginVertical: 2,
  },
  routeText: { fontSize: 13, fontWeight: '700', color: THEME.ink },
  tonnageChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radiusPill,
    backgroundColor: THEME.slateBg,
    borderWidth: 1,
    borderColor: THEME.slateBorder,
  },
  tonnageText: { fontSize: 12, fontWeight: '700', color: THEME.slateText },
  podSection: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: THEME.borderSoft,
  },

  // Profile
  profileHeader: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  profileName: { fontSize: 18, fontWeight: '800', color: THEME.ink },
  profileEmail: { fontSize: 13, color: THEME.muted, marginTop: 2, marginBottom: 6 },
  infoDivider: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: THEME.borderSoft,
    gap: 10,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoText: { flex: 1, fontSize: 13, color: THEME.muted, fontWeight: '600' },

  // Empty States
  emptyCard: {
    backgroundColor: THEME.surface,
    borderRadius: THEME.radiusCard,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 28,
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: THEME.primarySoft,
    borderWidth: 1,
    borderColor: THEME.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: THEME.ink },
  emptySub: { fontSize: 13, color: THEME.muted, textAlign: 'center', marginTop: 4 },
  emptyInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.surfaceSubtle,
  },
  emptyInlineText: { fontSize: 13, color: THEME.mutedLight },

  // Helpers
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },

  // Solid Bottom Tab Bar
  tabBar: {
    flexDirection: 'row',
    backgroundColor: THEME.surface,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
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
    borderRadius: THEME.radiusPill,
    backgroundColor: 'transparent',
  },
  tabIconPillActive: {
    backgroundColor: THEME.primary,
  },
  tabText: { fontSize: 10, fontWeight: '700', color: THEME.mutedLight },
  tabTextActive: { color: THEME.primary, fontWeight: '800' },
});
