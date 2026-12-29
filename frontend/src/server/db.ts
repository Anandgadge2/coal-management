import { Pool, type PoolClient } from 'pg';
import fs from 'node:fs';
import path from 'node:path';

export interface QueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number | null;
}

export interface DbClient {
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<QueryResult<T>>;
}

type Connections = {
  pgPool?: Pool;
  initPromise?: Promise<void> | null;
  errorHandlerAttached?: boolean;
};

const TRANSIENT_DB_CODES = new Set([
  'ECONNRESET',
  'ETIMEDOUT',
  'EPIPE',
  'ECONNREFUSED',
  '57P01',
  '57P02',
  '57P03',
]);

function isTransientConnectionError(err: unknown, depth = 0): boolean {
  if (!err || typeof err !== 'object' || depth > 3) return false;
  const { code, message = '', cause } = err as {
    code?: string;
    message?: string;
    cause?: unknown;
  };
  if (code && TRANSIENT_DB_CODES.has(code)) return true;
  if (
    message.includes('ECONNRESET') ||
    message.includes('Connection terminated') ||
    message.includes('connection timeout') ||
    message.includes('Client has encountered a connection error') ||
    message.includes('timeout expired')
  ) {
    return true;
  }
  return cause ? isTransientConnectionError(cause, depth + 1) : false;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const runtime = globalThis as typeof globalThis & { coalFlowConnections?: Connections };
const connections: Connections = runtime.coalFlowConnections ??= {};

function requireDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      'DATABASE_URL is required. CoalFlow strictly uses PostgreSQL and no embedded database fallback is configured.',
    );
  }
  // Explicitly promote sslmode=require -> sslmode=verify-full to silence pg v9 SECURITY WARNING
  // while keeping strict TLS certificate verification (unless uselibpqcompat is requested).
  try {
    const parsed = new URL(url);
    const sslMode = parsed.searchParams.get('sslmode');
    if (
      (sslMode === 'require' || sslMode === 'prefer' || sslMode === 'verify-ca') &&
      !parsed.searchParams.has('uselibpqcompat')
    ) {
      parsed.searchParams.set('sslmode', 'verify-full');
      return parsed.toString();
    }
  } catch {
    // Non-standard connection string format; pass through unchanged
  }
  return url;
}

export function getPool(): Pool {
  if (!connections.pgPool) {
    connections.pgPool = new Pool({
      connectionString: requireDatabaseUrl(),
      max: 12,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10_000,
      statement_timeout: 15_000,
    });
    connections.errorHandlerAttached = false;
  }
  if (!connections.errorHandlerAttached) {
    connections.pgPool.on('error', (err) => {
      // Idle Neon pooler connections can be reset by the remote proxy; absorb
      // pool-level idle errors so Node never crashes with uncaughtException.
      console.warn(
        '[CoalFlow DB Pool] Idle client error (will reconnect automatically):',
        (err as { code?: string }).code || err.message,
      );
    });
    connections.errorHandlerAttached = true;
  }
  return connections.pgPool;
}

export async function closePool(): Promise<void> {
  if (connections.pgPool) {
    await connections.pgPool.end();
    connections.pgPool = undefined;
    connections.errorHandlerAttached = false;
    connections.initPromise = null;
  }
}

function wrapPoolClient(client: PoolClient): DbClient {
  return {
    async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
      const res = await client.query(sql, params);
      return { rows: res.rows as T[], rowCount: res.rowCount };
    },
  };
}

export async function runMigrations(client: DbClient): Promise<void> {
  const migrationsDir = path.join(process.cwd(), 'db', 'migrations');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    await client.query(sql);
  }
}

export async function ensureDbReady(): Promise<void> {
  if (!connections.initPromise) {
    connections.initPromise = (async () => {
      const client = await getPool().connect();
      try {
        // Single round-trip readiness check instead of 3 sequential queries
        const check = await client.query<{
          orgs_exists: string | null;
          roles_exists: string | null;
          v3_exists: string | null;
          r4_exists: string | null;
          exceptions_exists: string | null;
        }>(
          `SELECT
             to_regclass('public.organisations') AS orgs_exists,
             to_regclass('public.roles') AS roles_exists,
             to_regclass('public.onboarding_progress') AS v3_exists,
             to_regclass('public.queue_pools') AS r4_exists,
             to_regclass('public.exceptions') AS exceptions_exists`,
        );
        const row = check.rows[0];
        if (!row?.orgs_exists || !row?.roles_exists || !row?.v3_exists || !row?.r4_exists || !row?.exceptions_exists) {
          const wrapped = wrapPoolClient(client);
          await runMigrations(wrapped);
          const countRes = await client.query(`SELECT COUNT(*)::int AS cnt FROM organisations`);
          if ((countRes.rows[0]?.cnt ?? 0) === 0 && process.env.NODE_ENV !== 'test') {
            const { seedDatabase } = await import('../../db/seed-data');
            await seedDatabase(wrapped);
          } else {
            const permRes = await client.query(`SELECT COUNT(*)::int AS cnt FROM permissions`);
            if ((permRes.rows[0]?.cnt ?? 0) === 0) {
              const { seedRbac } = await import('../../db/seed-data');
              await seedRbac(wrapped);
            }
          }
        }
      } finally {
        client.release();
      }
    })().catch((err) => {
      connections.initPromise = null;
      throw err;
    });
  }
  await connections.initPromise;
}

export async function query<T = Record<string, unknown>>(
  sql: string,
  params?: unknown[],
  maxAttempts = 3,
): Promise<QueryResult<T>> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await ensureDbReady();
      const res = await getPool().query(sql, params);
      return { rows: res.rows as T[], rowCount: res.rowCount };
    } catch (err) {
      lastErr = err;
      if (isTransientConnectionError(err) && attempt < maxAttempts) {
        await sleep(250 * attempt);
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

export async function withTransaction<T>(
  fn: (tx: DbClient) => Promise<T>,
  maxAttempts = 3,
): Promise<T> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let client: PoolClient;
    let began = false;
    try {
      await ensureDbReady();
      client = await getPool().connect();
    } catch (err: unknown) {
      if (isTransientConnectionError(err) && attempt < maxAttempts) {
        await sleep(250 * attempt);
        continue;
      }
      throw err;
    }
    try {
      await client.query('BEGIN');
      began = true;
      const result = await fn(wrapPoolClient(client));
      await client.query('COMMIT');
      return result;
    } catch (err: unknown) {
      if (began) {
        await client.query('ROLLBACK').catch(() => undefined);
      }
      const pgCode = (err as { code?: string })?.code;
      if (
        ((pgCode === '40001' || pgCode === '40P01') || (!began && isTransientConnectionError(err))) &&
        attempt < maxAttempts
      ) {
        if (!began) await sleep(250 * attempt);
        continue;
      }
      throw err;
    } finally {
      client.release();
    }
  }
  throw new Error('Transaction failed after maximum retry attempts.');
}
