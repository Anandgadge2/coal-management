import AsyncStorage from '@react-native-async-storage/async-storage';

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export interface MobileUser {
  userId: string;
  displayName: string;
  email: string;
  role: string;
  orgId: string;
  orgName: string;
  orgKind?: string;
  siteName?: string | null;
}

export interface PendingCommand {
  key: string;
  operation: string;
  endpoint: string;
  method: 'POST' | 'PUT' | 'PATCH';
  body: Record<string, unknown>;
  createdAt: string;
  attempts: number;
  lastError?: string;
  status: 'queued' | 'sending' | 'failed';
}

const API_URL_KEY = 'coalflow_api_url';
const SESSION_KEY = 'coalflow_mobile_user';
const TOKEN_KEY = 'coalflow_mobile_token';
const QUEUE_KEY = 'coalflow_offline_queue';
const THEME_KEY = 'coalflow_theme_mode';
const CACHE_KEY = 'coalflow_workspace_cache';

export const DEFAULT_API_URL = 'https://coal-frontend-pugarch.vercel.app/api/v1';

export interface WorkspaceCache {
  trips: unknown[];
  queueItems: unknown[];
  cases: unknown[];
  notifications?: unknown[];
  master: unknown;
  lastSyncedAt: string | null;
}

export async function loadWorkspaceCache(): Promise<WorkspaceCache | null> {
  const raw = await AsyncStorage.getItem(CACHE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as WorkspaceCache;
  } catch {
    return null;
  }
}

export async function saveWorkspaceCache(cache: WorkspaceCache): Promise<void> {
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Non-fatal cache error
  }
}

export async function clearWorkspaceCache(): Promise<void> {
  await AsyncStorage.removeItem(CACHE_KEY);
}

export async function loadThemeMode(): Promise<'dark' | 'light'> {
  const saved = await AsyncStorage.getItem(THEME_KEY);
  return saved === 'light' ? 'light' : 'dark';
}

export async function saveThemeMode(mode: 'dark' | 'light'): Promise<void> {
  await AsyncStorage.setItem(THEME_KEY, mode);
}

export async function getAuthToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function saveAuthToken(token: string | null): Promise<void> {
  if (!token) {
    await AsyncStorage.removeItem(TOKEN_KEY);
  } else {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  }
}

export async function getApiBaseUrl(): Promise<string> {
  const saved = await AsyncStorage.getItem(API_URL_KEY);
  return saved?.trim() || DEFAULT_API_URL;
}

export async function setApiBaseUrl(url: string): Promise<void> {
  await AsyncStorage.setItem(API_URL_KEY, url.replace(/\/+$/, ''));
}

export async function saveMobileUser(user: MobileUser | null): Promise<void> {
  if (!user) {
    await AsyncStorage.removeItem(SESSION_KEY);
  } else {
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(user));
  }
}

export async function loadMobileUser(): Promise<MobileUser | null> {
  const raw = await AsyncStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as MobileUser;
  } catch {
    return null;
  }
}

export async function loadOfflineQueue(): Promise<PendingCommand[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as PendingCommand[];
  } catch {
    return [];
  }
}

export async function enqueueOfflineCommand(
  cmd: Omit<PendingCommand, 'attempts' | 'status' | 'createdAt'>,
): Promise<PendingCommand[]> {
  const current = await loadOfflineQueue();
  const next: PendingCommand[] = [
    ...current,
    {
      ...cmd,
      createdAt: new Date().toISOString(),
      attempts: 0,
      status: 'queued',
    },
  ];
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  return next;
}

export async function clearOfflineQueue(): Promise<void> {
  await AsyncStorage.removeItem(QUEUE_KEY);
}

export async function removeOfflineCommand(key: string): Promise<PendingCommand[]> {
  const current = await loadOfflineQueue();
  const next = current.filter((cmd) => cmd.key !== key);
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  return next;
}

export async function flushOfflineQueue(): Promise<{
  sent: number;
  remaining: PendingCommand[];
  firstError?: string;
}> {
  const [baseUrl, token] = await Promise.all([getApiBaseUrl(), getAuthToken()]);
  const current = await loadOfflineQueue();
  const remaining: PendingCommand[] = [];
  let sent = 0;
  let firstError: string | undefined;

  for (const cmd of current) {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Idempotency-Key': cmd.key,
      };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${baseUrl}${cmd.endpoint}`, {
        method: cmd.method,
        headers,
        body: JSON.stringify(cmd.body),
      });
      if (res.ok) {
        sent++;
      } else {
        const raw = await res.text().catch(() => '');
        let friendly = `HTTP ${res.status}`;
        try {
          const parsed = JSON.parse(raw) as { message?: string; error?: string };
          friendly = parsed.message || parsed.error || friendly;
        } catch {
          if (raw) friendly = raw.slice(0, 140);
        }
        if (!firstError) firstError = friendly;
        remaining.push({
          ...cmd,
          attempts: cmd.attempts + 1,
          status: 'failed',
          lastError: friendly,
        });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Network unavailable';
      if (!firstError) firstError = msg;
      remaining.push({
        ...cmd,
        attempts: cmd.attempts + 1,
        status: 'queued',
        lastError: msg,
      });
    }
  }

  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  return { sent, remaining, firstError };
}

export async function apiRequest<T = unknown>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const [baseUrl, token] = await Promise.all([getApiBaseUrl(), getAuthToken()]);
  const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch(`${baseUrl}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errBody = data as { message?: string; error?: string; code?: string };
    throw new ApiError(
      errBody.message || errBody.error || `Request failed (${res.status})`,
      res.status,
      errBody.code,
    );
  }
  return data as T;
}
