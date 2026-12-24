import React, { useEffect, useState, useCallback } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import QRCode from 'react-native-qrcode-svg';
import {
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

const COLORS = {
  canvas: '#F5F6FA',
  surface: '#FFFFFF',
  border: '#E5E6EF',
  ink: '#191B2D',
  muted: '#565B72',
  primary: '#5340C9',
  selected: '#EFEDFF',
  successBg: '#DEF6EE',
  successText: '#116049',
  warnBg: '#FFF1D8',
  warnText: '#814406',
  dangerBg: '#FCE8E7',
  dangerText: '#942B34',
};

type DriverTab = 'home' | 'trips' | 'pass' | 'grievances' | 'profile';
type TransporterTab = 'home' | 'checkin' | 'queue' | 'trips' | 'profile';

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

function PickerGroup({
  label,
  options,
  selectedId,
  onSelect,
}: {
  label: string;
  options: Array<{ id: string; label: string }>;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <View style={{ marginTop: 12 }}>
      <Text style={styles.label}>{label}</Text>
      {options.length === 0 ? (
        <Text style={styles.muted}>No options loaded yet — pull to refresh.</Text>
      ) : (
        <View style={styles.localeRow}>
          {options.map((opt) => (
            <TouchableOpacity
              key={opt.id}
              onPress={() => onSelect(opt.id)}
              style={[styles.chip, selectedId === opt.id && styles.chipActive]}
            >
              <Text style={[styles.chipText, selectedId === opt.id && styles.chipTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [locale, setLocale] = useState<MobileLocale>('en-IN');
  const [user, setUser] = useState<MobileUser | null>(null);
  const [apiUrl, setApiUrlInput] = useState('https://your-coalflow-portal.vercel.app/api/v1');

  // Auth form
  const [email, setEmail] = useState('driver@coalflow.local');
  const [password, setPassword] = useState('');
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
  const [caseCategory, setCaseCategory] = useState<'revenue' | 'rto' | 'stoppage' | 'unclear'>('rto');
  const [caseDistrict, setCaseDistrict] = useState('OD-ANGUL');
  const [caseText, setCaseText] = useState('');

  // Delivery proof form (Driver)
  const [receivedTonnes, setReceivedTonnes] = useState('');
  const [proofRef, setProofRef] = useState('');

  // FIFO check-in form (Transporter — real selectors!)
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
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </SafeAreaView>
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

  if (!user) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar style="dark" />
        <ScrollView contentContainerStyle={styles.authContainer}>
          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>CF</Text>
          </View>
          <Text style={styles.title}>{tr('appTitle', locale)}</Text>
          <Text style={styles.subtitle}>{tr('signInSubtitle', locale)}</Text>

          <View style={styles.localeRow}>
            {LOCALE_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.code}
                onPress={() => setLocale(opt.code)}
                style={[styles.chip, locale === opt.code && styles.chipActive]}
              >
                <Text style={[styles.chipText, locale === opt.code && styles.chipTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>{tr('emailLabel', locale)}</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              style={styles.input}
            />

            <Text style={styles.label}>{tr('passwordLabel', locale)}</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Enter password"
              style={styles.input}
            />

            <Text style={styles.label}>API Server URL</Text>
            <TextInput
              value={apiUrl}
              onChangeText={setApiUrlInput}
              autoCapitalize="none"
              style={styles.input}
            />

            <TouchableOpacity disabled={authBusy} onPress={handleLogin} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>
                {authBusy ? 'Signing in…' : tr('signIn', locale)}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const activeTrip = trips[0];
  const tabs: Array<{ key: string; label: string }> = isDriver
    ? [
        { key: 'home', label: tr('tabHome', locale) },
        { key: 'trips', label: tr('tabTrips', locale) },
        { key: 'pass', label: tr('tabPass', locale) },
        { key: 'grievances', label: tr('tabGrievances', locale) },
        { key: 'profile', label: tr('tabProfile', locale) },
      ]
    : [
        { key: 'home', label: tr('tabHome', locale) },
        { key: 'checkin', label: tr('tabCheckIn', locale) },
        { key: 'queue', label: tr('tabQueue', locale) },
        { key: 'trips', label: tr('tabTrips', locale) },
        { key: 'profile', label: tr('tabProfile', locale) },
      ];
  const currentTab = isDriver ? driverTab : transporterTab;

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>{tr('appTitle', locale)}</Text>
          <Text style={styles.headerSub}>
            {user.displayName} · {user.role.replace('_', ' ')}
          </Text>
        </View>
        {pendingQueue.length > 0 && (
          <View style={styles.warnBadge}>
            <Text style={styles.warnBadgeText}>{pendingQueue.length} queued</Text>
          </View>
        )}
      </View>

      <ScrollView
        style={styles.body}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadWorkspaceData} />}
      >
        {currentTab === 'home' && (
          <View style={styles.section}>
            <View style={styles.heroCard}>
              <Text style={styles.heroLabel}>
                {isDriver ? tr('nextPickup', locale) : 'FIFO Fleet Readiness'}
              </Text>
              <Text style={styles.heroMetric}>
                {isDriver ? activeTrip?.code || 'No active trip' : `${queueItems.length} in queue`}
              </Text>
              <Text style={styles.heroMeta}>
                {isDriver
                  ? activeTrip
                    ? `${activeTrip.plate_no ?? ''} · Reporting clock ${countdownText}`
                    : 'Assigned trips appear here automatically.'
                  : `${trips.length} trips synced · ${master.vehicles.length} vehicles loaded`}
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Offline Sync Queue</Text>
              <Text style={styles.muted}>
                {pendingQueue.length === 0
                  ? tr('offlineBadge', locale)
                  : `${pendingQueue.length} item(s) — ${tr('syncPending', locale)}`}
              </Text>
              <TouchableOpacity
                disabled={syncing}
                onPress={handleSyncNow}
                style={[styles.secondaryBtn, { marginTop: 12 }]}
              >
                <Text style={styles.secondaryBtnText}>
                  {syncing ? 'Syncing…' : tr('syncNow', locale)}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {isDriver && driverTab === 'pass' && (
          <View style={styles.section}>
            <View style={[styles.card, { alignItems: 'center' }]}>
              <Text style={styles.cardTitle}>Digital Trip QR Pass</Text>
              <Text style={[styles.muted, { marginBottom: 16 }]}>
                Reporting window countdown: {countdownText}
              </Text>
              <View style={styles.qrBox}>
                <QRCode
                  value={activeTrip?.pass_token || activeTrip?.code || 'NO-ACTIVE-TRIP'}
                  size={200}
                />
              </View>
              <Text style={[styles.cardTitle, { marginTop: 16 }]}>
                {activeTrip?.code || 'No assigned trip'}
              </Text>
              <Text style={styles.muted}>{activeTrip?.plate_no || '—'}</Text>
            </View>
          </View>
        )}

        {isDriver && driverTab === 'grievances' && (
          <View style={styles.section}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{tr('raiseGrievance', locale)}</Text>
              <Text style={styles.privacyNote}>{tr('grievancePrivacy', locale)}</Text>

              <Text style={styles.label}>Category</Text>
              <View style={styles.localeRow}>
                {(['rto', 'revenue', 'stoppage', 'unclear'] as const).map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => setCaseCategory(cat)}
                    style={[styles.chip, caseCategory === cat && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, caseCategory === cat && styles.chipTextActive]}>
                      {cat.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>District code</Text>
              <TextInput value={caseDistrict} onChangeText={setCaseDistrict} style={styles.input} />

              <Text style={styles.label}>Incident description</Text>
              <TextInput
                value={caseText}
                onChangeText={setCaseText}
                multiline
                numberOfLines={4}
                placeholder="Describe what happened..."
                style={[styles.input, { height: 96, textAlignVertical: 'top', paddingTop: 10 }]}
              />

              <TouchableOpacity onPress={submitGrievance} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>{tr('submitGrievance', locale)}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>My Grievance History ({cases.length})</Text>
              {cases.length === 0 ? (
                <Text style={styles.muted}>No submitted tickets yet.</Text>
              ) : (
                cases.map((c) => (
                  <View key={c.id} style={styles.listRow}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.rowTitle}>{c.ticket_no || c.id.slice(0, 8)}</Text>
                      <Text style={styles.statusPill}>{c.status || 'received'}</Text>
                    </View>
                    <Text style={styles.muted}>
                      {(c.category || 'unclear').toUpperCase()} · {c.district_code || '—'}
                    </Text>
                  </View>
                ))
              )}
            </View>
          </View>
        )}

        {!isDriver && transporterTab === 'checkin' && (
          <View style={styles.section}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{tr('fifoCheckIn', locale)}</Text>
              <Text style={styles.muted}>
                Select from verified records below. Rank 3 distinct destinations.
              </Text>

              <PickerGroup
                label="Queue Pool"
                options={master.pools.map((p) => ({ id: p.id, label: p.name }))}
                selectedId={poolId}
                onSelect={(id) => {
                  setPoolId(id);
                  setPointId('');
                }}
              />
              <PickerGroup
                label="Reporting Point"
                options={filteredPoints.map((p) => ({ id: p.id, label: p.name }))}
                selectedId={pointId}
                onSelect={setPointId}
              />
              <PickerGroup
                label="Vehicle"
                options={master.vehicles.map((v) => ({
                  id: v.id,
                  label: `${v.plate_no} (${(Number(v.capacity_kg) / 1000).toFixed(0)}t)`,
                }))}
                selectedId={vehicleId}
                onSelect={setVehicleId}
              />
              <PickerGroup
                label="Driver"
                options={master.drivers.map((d) => ({ id: d.id, label: d.name }))}
                selectedId={driverId}
                onSelect={setDriverId}
              />
              <PickerGroup
                label="Destination Preference 1"
                options={master.destinations.map((d) => ({ id: d.id, label: d.name }))}
                selectedId={dest1}
                onSelect={setDest1}
              />
              <PickerGroup
                label="Destination Preference 2"
                options={master.destinations.map((d) => ({ id: d.id, label: d.name }))}
                selectedId={dest2}
                onSelect={setDest2}
              />
              <PickerGroup
                label="Destination Preference 3"
                options={master.destinations.map((d) => ({ id: d.id, label: d.name }))}
                selectedId={dest3}
                onSelect={setDest3}
              />

              <TouchableOpacity onPress={submitCheckIn} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>{tr('submitCheckIn', locale)}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {!isDriver && transporterTab === 'queue' && (
          <View style={styles.section}>
            {queueItems.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.muted}>No trucks waiting in the FIFO queue.</Text>
              </View>
            ) : (
              queueItems.map((q) => (
                <View key={q.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>
                      #{q.seq} · {q.plate_no}
                    </Text>
                    <Text style={styles.statusPill}>{q.status}</Text>
                  </View>
                  <Text style={styles.muted}>
                    {q.driver_name} · {q.point_name}
                  </Text>
                  {q.last_match_reason ? (
                    <Text style={[styles.muted, { marginTop: 4 }]}>{q.last_match_reason}</Text>
                  ) : null}
                </View>
              ))
            )}
          </View>
        )}

        {currentTab === 'trips' && (
          <View style={styles.section}>
            {trips.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.muted}>No trips assigned yet.</Text>
              </View>
            ) : (
              trips.map((t) => (
                <View key={t.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>{t.code}</Text>
                    <Text style={styles.statusPill}>{t.state || 'assigned'}</Text>
                  </View>
                  <Text style={styles.muted}>
                    {t.plate_no || '—'} · {t.site_name || 'Mine'} → {t.destination_name || 'Plant'}
                  </Text>
                  {t.planned_kg && (
                    <Text style={styles.muted}>
                      Planned: {(Number(t.planned_kg) / 1000).toFixed(3)} t
                    </Text>
                  )}
                  {isDriver && (
                    <View style={{ marginTop: 12, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10 }}>
                      <Text style={styles.label}>Submit Delivery Proof</Text>
                      <TextInput
                        value={receivedTonnes}
                        onChangeText={setReceivedTonnes}
                        keyboardType="decimal-pad"
                        placeholder="Received tonnes (e.g. 24.5)"
                        style={styles.input}
                      />
                      <TextInput
                        value={proofRef}
                        onChangeText={setProofRef}
                        placeholder="Receipt / POD number"
                        style={[styles.input, { marginTop: 8 }]}
                      />
                      <TouchableOpacity
                        onPress={() => submitDeliveryProof(t.id)}
                        style={styles.secondaryBtn}
                      >
                        <Text style={styles.secondaryBtnText}>Send Delivery Proof</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ))
            )}
          </View>
        )}

        {currentTab === 'profile' && (
          <View style={styles.section}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{user.displayName}</Text>
              <Text style={styles.muted}>{user.email}</Text>
              <Text style={styles.muted}>
                {user.orgName} · {user.role}
              </Text>

              <Text style={[styles.label, { marginTop: 16 }]}>Language</Text>
              <View style={styles.localeRow}>
                {LOCALE_OPTIONS.map((opt) => (
                  <TouchableOpacity
                    key={opt.code}
                    onPress={() => setLocale(opt.code)}
                    style={[styles.chip, locale === opt.code && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, locale === opt.code && styles.chipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity onPress={handleLogout} style={[styles.dangerBtn, { marginTop: 20 }]}>
                <Text style={styles.dangerBtnText}>{tr('signOut', locale)}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      <View style={styles.tabBar}>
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
              style={styles.tabItem}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
              {active && <View style={styles.tabIndicator} />}
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.canvas },
  authContainer: { padding: 20, justifyContent: 'center', flexGrow: 1 },
  brandMark: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  brandMarkText: { color: '#fff', fontWeight: '800', fontSize: 20 },
  title: { fontSize: 28, fontWeight: '800', color: COLORS.ink },
  subtitle: { fontSize: 14, color: COLORS.muted, marginTop: 4, marginBottom: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: COLORS.ink },
  headerSub: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  body: { flex: 1 },
  section: { padding: 16, gap: 12 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  heroCard: { backgroundColor: COLORS.ink, borderRadius: 16, padding: 20 },
  heroLabel: { color: '#C7CBE0', fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  heroMetric: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', marginTop: 6 },
  heroMeta: { color: '#D6D9EC', fontSize: 13, marginTop: 6 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.ink },
  rowTitle: { fontSize: 14, fontWeight: '700', color: COLORS.ink },
  listRow: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10, marginTop: 10 },
  muted: { fontSize: 13, color: COLORS.muted, marginTop: 4 },
  privacyNote: {
    marginTop: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.successBg,
    color: COLORS.successText,
    fontSize: 12,
    fontWeight: '600',
  },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.ink, marginTop: 10, marginBottom: 6 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: COLORS.canvas,
    color: COLORS.ink,
    fontSize: 15,
  },
  localeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  chipActive: { backgroundColor: COLORS.selected, borderColor: COLORS.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: COLORS.muted },
  chipTextActive: { color: COLORS.primary },
  primaryBtn: {
    marginTop: 16,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  secondaryBtn: {
    marginTop: 10,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { color: COLORS.ink, fontWeight: '600', fontSize: 14 },
  dangerBtn: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: COLORS.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerBtnText: { color: COLORS.dangerText, fontWeight: '700', fontSize: 15 },
  qrBox: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusPill: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: COLORS.primary,
    backgroundColor: COLORS.selected,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  warnBadge: {
    backgroundColor: COLORS.warnBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  warnBadgeText: { color: COLORS.warnText, fontSize: 11, fontWeight: '700' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    minHeight: 56,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    minHeight: 48,
  },
  tabText: { fontSize: 12, fontWeight: '600', color: COLORS.muted },
  tabTextActive: { color: COLORS.primary, fontWeight: '700' },
  tabIndicator: {
    marginTop: 4,
    height: 3,
    width: 24,
    borderRadius: 99,
    backgroundColor: COLORS.primary,
  },
});
