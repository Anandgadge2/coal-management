import { Router, type Response } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { logger } from '../utils/logger.js';

export const pagesRouter = Router();
pagesRouter.use(requireAuth);

// GET /api/v1/pages/supply
pagesRouter.get('/supply', async (req: AuthedRequest, res: Response) => {
  try {
    const actor = req.actor!;
    const isAdmin = actor.membership.role === 'administrator';
    const [sitesRes, listingsRes] = await Promise.all([
      pool.query(
        `SELECT id, name, code FROM sites ${isAdmin ? '' : 'WHERE supplier_id = $1'} ORDER BY name ASC`,
        isAdmin ? [] : [actor.membership.orgId],
      ),
      pool.query(
        `SELECT l.id, l.site_id, s.name AS site_name, l.grade,
                l.open_at, l.close_at, l.start_day::text, l.end_day::text,
                l.total_kg::text, l.approved_kg::text, l.status, l.policy_version, l.version,
                COALESCE(SUM(CASE WHEN r.state = 'pending' THEN 1 ELSE 0 END), 0)::int AS pending_count
         FROM listings l
         JOIN sites s ON s.id = l.site_id
         LEFT JOIN requests r ON r.listing_id = l.id
         GROUP BY l.id, s.name
         ORDER BY l.created_at DESC`,
      ),
    ]);
    res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=60');
    res.json({ actor, sites: sitesRes.rows, listings: listingsRes.rows });
  } catch (err) {
    logger.error('GET /api/v1/pages/supply error', err);
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Unexpected server error.' });
  }
});

// GET /api/v1/pages/settings
pagesRouter.get('/settings', async (req: AuthedRequest, res: Response) => {
  try {
    const actor = req.actor!;
    const [memRes, rolesRes, orgSetRes, siteRes] = await Promise.all([
      pool.query(
        `SELECT m.id, u.display_name, u.email, o.name AS org_name, m.role, r.name AS role_name, m.active
         FROM memberships m
         JOIN users u ON u.id = m.user_id
         JOIN organisations o ON o.id = m.org_id
         LEFT JOIN roles r ON r.key = m.role
         ORDER BY o.name ASC, m.role ASC, u.display_name ASC`,
      ),
      pool.query(`SELECT key, name, is_system FROM roles ORDER BY is_system DESC, name ASC`),
      pool.query(
        `SELECT gps_enabled, finance_enabled, max_vehicles, max_drivers, max_trips_daily, quota_timezone, revision
         FROM org_settings WHERE org_id = $1`,
        [actor.membership.orgId],
      ),
      pool.query(`SELECT id, name FROM sites ORDER BY name ASC LIMIT 1`),
    ]);
    res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=60');
    res.json({
      actor,
      memberships: memRes.rows,
      roles: rolesRes.rows,
      orgSettings: orgSetRes.rows[0] ?? null,
      defaultSite: siteRes.rows[0] ?? null,
    });
  } catch (err) {
    logger.error('GET /api/v1/pages/settings error', err);
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Unexpected server error.' });
  }
});

// GET /api/v1/pages/me/tours
pagesRouter.get('/me/tours', async (req: AuthedRequest, res: Response) => {
  try {
    const actor = req.actor!;
    const q = await pool.query(
      `SELECT tour_key, tour_version, surface, step_key, state, completed_at, skipped_at, last_event_at
       FROM onboarding_progress WHERE membership_id = $1 AND surface = 'web'
       ORDER BY last_event_at DESC`,
      [actor.membership.membershipId],
    );
    res.setHeader('Cache-Control', 'private, max-age=30, stale-while-revalidate=120');
    res.json({ history: q.rows });
  } catch (err) {
    logger.error('GET /api/v1/pages/me/tours error', err);
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Unexpected server error.' });
  }
});
