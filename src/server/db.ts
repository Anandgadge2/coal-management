import { Pool, type PoolClient } from 'pg';
import { PGlite } from '@electric-sql/pglite';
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


// Route handlers and page bundles can evaluate this module separately.
// Share one pool or embedded database and its migration promise per Node process.
type Connections = {
  pgPool?: Pool;
  pgliteInstance?: PGlite | null;
  initPromise?: Promise<void> | null;
};
const runtime = globalThis as typeof globalThis & { coalFlowConnections?: Connections };
const connections: Connections = runtime.coalFlowConnections ??= {};

function isTestEnv(): boolean {
  return process.env.NODE_ENV === 'test' || Boolean(process.env.COALFLOW_TEST_DB);
}

function getPool(): Pool {
  if (!connections.pgPool) {
    connections.pgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
    });
  }
  return connections.pgPool;
}

async function getPglite(): Promise<PGlite> {
  if (!connections.pgliteInstance) {
    if (isTestEnv() || process.env.COALFLOW_PGLITE_MEMORY === 'true') {
      connections.pgliteInstance = new PGlite();
    } else if (process.env.VERCEL) {
      const tmpDir = '/tmp/.pglite/coalflow';
      fs.mkdirSync(path.dirname(tmpDir), { recursive: true });
      connections.pgliteInstance = new PGlite(tmpDir);
    } else {
      const dataDir = path.join(process.cwd(), '.pglite', 'coalflow');
      fs.mkdirSync(path.dirname(dataDir), { recursive: true });
      connections.pgliteInstance = new PGlite(dataDir);
    }
    await connections.pgliteInstance.waitReady;
  }
  return connections.pgliteInstance;
}

export function resetTestDb(): void {
  connections.pgliteInstance = null;
  connections.initPromise = null;
}

function wrapPoolClient(client: PoolClient): DbClient {
  return {
    async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
      const res = await client.query(sql, params);
      return { rows: res.rows as T[], rowCount: res.rowCount };
    },
  };
}

function wrapPglite(db: PGlite): DbClient {
  return {
    async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
      const res = await db.query<T>(sql, params);
      return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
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
    if (process.env.DATABASE_URL) {
      await client.query(sql);
    } else {
      const db = await getPglite();
      await db.exec(sql);
    }
  }
}

export async function ensureDbReady(): Promise<void> {
  if (!connections.initPromise) {
    connections.initPromise = (async () => {
      if (process.env.DATABASE_URL) {
        const client = await getPool().connect();
        try {
          const check = await client.query(
            `SELECT to_regclass('public.organisations') AS exists, to_regclass('public.roles') AS roles_exists, to_regclass('public.onboarding_progress') AS v3_exists`,
          );
          if (!check.rows[0]?.exists || !check.rows[0]?.roles_exists || !check.rows[0]?.v3_exists) {
            await runMigrations(wrapPoolClient(client));
          }
          const wrapped = wrapPoolClient(client);
          const countRes = await client.query(`SELECT COUNT(*)::int AS cnt FROM organisations`);
          if ((countRes.rows[0]?.cnt ?? 0) === 0 && !isTestEnv()) {
            const { seedDatabase } = await import('../../db/seed-data');
            await seedDatabase(wrapped);
          } else if ((await client.query(`SELECT COUNT(*)::int AS cnt FROM permissions`)).rows[0]?.cnt === 0) {
            const { seedRbac } = await import('../../db/seed-data');
            await seedRbac(wrapped);
          }
        } finally {
          client.release();
        }
      } else {
        const db = await getPglite();
        const wrapped = wrapPglite(db);
        const check = await db.query<{ exists: string | null; roles_exists: string | null; v3_exists: string | null }>(
          `SELECT to_regclass('public.organisations') AS exists, to_regclass('public.roles') AS roles_exists, to_regclass('public.onboarding_progress') AS v3_exists`,
        );
        if (!check.rows[0]?.exists || !check.rows[0]?.roles_exists || !check.rows[0]?.v3_exists) {
          await runMigrations(wrapped);
        }
        const countRes = await db.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt FROM organisations`,
        );
        if ((countRes.rows[0]?.cnt ?? 0) === 0 && !isTestEnv()) {
          const { seedDatabase } = await import('../../db/seed-data');
          await seedDatabase(wrapped);
        } else {
          const permRes = await db.query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM permissions`);
          if ((permRes.rows[0]?.cnt ?? 0) === 0) {
            const { seedRbac } = await import('../../db/seed-data');
            await seedRbac(wrapped);
          }
        }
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
): Promise<QueryResult<T>> {
  await ensureDbReady();
  if (process.env.DATABASE_URL) {
    const res = await getPool().query(sql, params);
    return { rows: res.rows as T[], rowCount: res.rowCount };
  }
  const db = await getPglite();
  return wrapPglite(db).query<T>(sql, params);
}

export async function withTransaction<T>(
  fn: (tx: DbClient) => Promise<T>,
  maxAttempts = 3,
): Promise<T> {
  await ensureDbReady();

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (process.env.DATABASE_URL) {
      const client = await getPool().connect();
      try {
        await client.query('BEGIN');
        const result = await fn(wrapPoolClient(client));
        await client.query('COMMIT');
        return result;
      } catch (err: unknown) {
        await client.query('ROLLBACK').catch(() => undefined);
        const pgCode = (err as { code?: string })?.code;
        if ((pgCode === '40001' || pgCode === '40P01') && attempt < maxAttempts) {
          continue;
        }
        throw err;
      } finally {
        client.release();
      }
    } else {
      const db = await getPglite();
      try {
        return await db.transaction(async (tx) => {
          return fn({
            async query<R = Record<string, unknown>>(sql: string, params?: unknown[]) {
              const res = await tx.query<R>(sql, params);
              return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
            },
          });
        });
      } catch (err: unknown) {
        const pgCode = (err as { code?: string })?.code;
        if ((pgCode === '40001' || pgCode === '40P01') && attempt < maxAttempts) {
          continue;
        }
        throw err;
      }
    }
  }
  throw new Error('Transaction failed after maximum retry attempts.');
}
