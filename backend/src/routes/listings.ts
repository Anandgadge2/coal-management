import { Router, type Request, type Response } from 'express';
import { pool } from '../db/pool.js';
import { logger } from '../utils/logger.js';

export const listingsRouter = Router();

listingsRouter.get('/', async (_req: Request, res: Response) => {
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
    logger.error('GET /api/v1/listings error', err);
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Unexpected server error.' });
  }
});
