/**
 * CoalFlow Frontend API Client
 * Calls Express / Next.js APIs cleanly with AbortController cancellation and
 * smart HTTP cache defaults (allows browser stale-while-revalidate on GETs).
 */

export function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

const activeControllers = new Map<string, AbortController>();

export async function apiFetch<T = unknown>(
  path: string,
  init: RequestInit & { cancelKey?: string } = {},
): Promise<{ ok: boolean; status: number; data: T; aborted?: boolean }> {
  const { cancelKey, signal, ...rest } = init;
  const method = (rest.method || 'GET').toUpperCase();
  const url = path.startsWith('http') ? path : `${getApiBaseUrl()}${path}`;

  let effectiveSignal = signal;
  let controller: AbortController | null = null;
  if (cancelKey && !signal) {
    activeControllers.get(cancelKey)?.abort();
    controller = new AbortController();
    activeControllers.set(cancelKey, controller);
    effectiveSignal = controller.signal;
  }

  try {
    const res = await fetch(url, {
      ...rest,
      signal: effectiveSignal,
      credentials: 'include',
      cache: rest.cache ?? (method === 'GET' ? 'default' : 'no-store'),
    });
    const data = (await res.json().catch(() => null)) as T;
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: false, status: 0, data: null as T, aborted: true };
    }
    throw err;
  } finally {
    if (cancelKey && controller && activeControllers.get(cancelKey) === controller) {
      activeControllers.delete(cancelKey);
    }
  }
}
