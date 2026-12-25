interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const g = globalThis as typeof globalThis & {
  __coalFlowServerCache?: Map<string, CacheEntry<unknown>>;
};

function store(): Map<string, CacheEntry<unknown>> {
  if (!g.__coalFlowServerCache) {
    g.__coalFlowServerCache = new Map();
  }
  return g.__coalFlowServerCache;
}

export async function getOrSetCache<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
): Promise<T> {
  const map = store();
  const hit = map.get(key);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.value as T;
  }
  const value = await loader();
  map.set(key, { value, expiresAt: Date.now() + ttlMs });
  return value;
}

export function invalidateCachePrefix(prefix: string): void {
  const map = store();
  for (const key of map.keys()) {
    if (key.startsWith(prefix)) {
      map.delete(key);
    }
  }
}
