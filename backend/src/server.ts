import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Pool } from 'pg';

const PORT = Number(process.env.PORT ?? 4000);
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000';
const RAW_DB_URL = process.env.DATABASE_URL?.trim();

if (!RAW_DB_URL) {
  throw new Error('DATABASE_URL is required. CoalFlow backend strictly uses PostgreSQL.');
}

function normalizeDatabaseUrl(url: string): string {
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
    // pass through unchanged
  }
  return url;
}

const pool = new Pool({
  connectionString: normalizeDatabaseUrl(RAW_DB_URL),
  max: 10,
  idleTimeoutMillis: 60_000,
  connectionTimeoutMillis: 15_000,
  keepAlive: true,
});

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(
  cors({
    origin: FRONTEND_ORIGIN.split(',').map((s) => s.trim()),
    credentials: true,
  }),
);
app.use(express.json({ limit: '1mb' }));

// Health check verifying live PostgreSQL connectivity
app.get('/health', async (_req: Request, res: Response) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, database: 'postgresql', time: new Date().toISOString() });
  } catch (err) {
    console.error('[CoalFlow Backend] Health check failed:', err);
    res.status(503).json({ ok: false, database: 'unavailable' });
  }
});

// Single-round-trip login endpoint
app.post('/api/v1/auth/login', async (req: Request, res: Response) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const expected = process.env.DEMO_PASSWORD ?? 'CoalFlow@2026';

    if (!email || !password) {
      res.status(422).json({ code: 'INVALID_INPUT', message: 'Email and password are required.' });
      return;
    }

    const a = Buffer.from(password, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
      return;
    }

    const q = await pool.query(
      `SELECT
         u.id AS user_id, u.display_name, u.email,
         m.id AS membership_id, m.role, m.site_id,
         o.id AS org_id, o.name AS org_name, o.kind AS org_kind,
         r.name AS role_name, r.home_path,
         s.name AS site_name,
         COALESCE(
           (SELECT array_agg(rp.permission_key ORDER BY rp.permission_key ASC)
            FROM role_permissions rp WHERE rp.role_key = m.role),
           ARRAY[]::text[]
         ) AS permissions
       FROM users u
       JOIN memberships m ON m.user_id = u.id AND m.active = true
       JOIN organisations o ON o.id = m.org_id AND o.status = 'active'
       LEFT JOIN roles r ON r.key = m.role
       LEFT JOIN sites s ON s.id = m.site_id
       WHERE lower(u.email) = $1 AND u.status = 'active'
       ORDER BY m.created_at ASC
       LIMIT 1`,
      [email],
    );

    const row = q.rows[0];
    if (!row) {
      res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
      return;
    }

    res.json({
      actor: {
        userId: row.user_id,
        displayName: row.display_name,
        email: row.email,
        membership: {
          membershipId: row.membership_id,
          orgId: row.org_id,
          orgName: row.org_name,
          orgKind: row.org_kind,
          role: row.role,
          roleName: row.role_name || row.role,
          homePath: row.home_path || '/supply',
          permissions: row.permissions ?? [],
          siteId: row.site_id,
          siteName: row.site_name,
        },
      },
    });
  } catch (err) {
    console.error('[CoalFlow Backend] Login error:', err);
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Unexpected server error.' });
  }
});

// Published coal listings
app.get('/api/v1/listings', async (_req: Request, res: Response) => {
  try {
    const q = await pool.query(
      `SELECT l.id, l.site_id, s.name AS site_name, l.grade,
              l.total_kg::text, l.approved_kg::text,
              (l.total_kg - l.approved_kg)::text AS available_kg,
              l.start_day::text, l.end_day::text, l.status, l.policy_version
       FROM listings l
       JOIN sites s ON s.id = l.site_id
       ORDER BY l.created_at DESC
       LIMIT 100`,
    );
    res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=60');
    res.json({ items: q.rows, asOf: new Date().toISOString() });
  } catch (err) {
    console.error('[CoalFlow Backend] Listings error:', err);
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Unexpected server error.' });
  }
});

app.listen(PORT, () => {
  console.log(`CoalFlow Express API listening on http://localhost:${PORT}`);
});
