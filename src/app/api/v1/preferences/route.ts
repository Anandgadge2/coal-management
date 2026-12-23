import { NextRequest } from 'next/server';
import { query } from '@/server/db';
import { requireSessionActor } from '@/server/auth';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { isSupportedLocale } from '@/i18n';
import { DomainError } from '@/domain/quota';

export async function GET(req: NextRequest) {
  try {
    const actor = await requireSessionActor();
    const surface = req.nextUrl.searchParams.get('surface') === 'mobile' ? 'mobile' : 'web';

    const res = await query<{
      locale: string;
      reduced_motion: boolean;
      density: string;
      saved_filters_json: Record<string, unknown>;
    }>(
      `SELECT locale, reduced_motion, density, saved_filters_json
       FROM preferences
       WHERE user_id = $1 AND surface = $2`,
      [actor.userId, surface],
    );

    const row = res.rows[0];
    return jsonOk({
      surface,
      locale: row?.locale ?? 'en-IN',
      reducedMotion: row?.reduced_motion ?? false,
      density: row?.density ?? 'comfortable',
      savedFilters: row?.saved_filters_json ?? {},
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const actor = await requireSessionActor();
    const body = await readJsonBody<{
      surface?: string;
      locale?: string;
      reducedMotion?: boolean;
      density?: string;
      savedFilters?: Record<string, unknown>;
    }>(req);

    const surface = body.surface === 'mobile' ? 'mobile' : 'web';
    const locale = body.locale ?? 'en-IN';
    if (!isSupportedLocale(locale)) {
      throw new DomainError('INVALID_LOCALE', `Unsupported locale: ${locale}.`, 422);
    }
    const reducedMotion = Boolean(body.reducedMotion);
    const density = body.density === 'compact' ? 'compact' : 'comfortable';
    const savedFilters = body.savedFilters ?? {};

    const res = await query<{
      locale: string;
      reduced_motion: boolean;
      density: string;
      saved_filters_json: Record<string, unknown>;
    }>(
      `INSERT INTO preferences (user_id, surface, locale, reduced_motion, density, saved_filters_json, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, now())
       ON CONFLICT (user_id, surface)
       DO UPDATE SET
         locale = EXCLUDED.locale,
         reduced_motion = EXCLUDED.reduced_motion,
         density = EXCLUDED.density,
         saved_filters_json = EXCLUDED.saved_filters_json,
         updated_at = now()
       RETURNING locale, reduced_motion, density, saved_filters_json`,
      [actor.userId, surface, locale, reducedMotion, density, JSON.stringify(savedFilters)],
    );

    const row = res.rows[0]!;
    return jsonOk({
      surface,
      locale: row.locale,
      reducedMotion: row.reduced_motion,
      density: row.density,
      savedFilters: row.saved_filters_json,
    });
  } catch (err) {
    return jsonError(err);
  }
}
