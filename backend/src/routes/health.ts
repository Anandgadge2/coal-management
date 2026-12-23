import { Router, type Request, type Response } from 'express';
import { pool } from '../db/pool.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req: Request, res: Response) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, database: 'postgresql', time: new Date().toISOString() });
  } catch (err) {
    console.error('[CoalFlow Backend] Health check failed:', err);
    res.status(503).json({ ok: false, database: 'unavailable' });
  }
});
