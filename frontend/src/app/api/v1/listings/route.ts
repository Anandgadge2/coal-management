import { NextRequest } from 'next/server';
import { requirePermission, requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { getOrSetCache, invalidateCachePrefix } from '@/server/cache';
import { runIdempotentCommand } from '@/server/idempotency';
import { jsonError, jsonOk } from '@/server/http';
import { assertIsoDate, DomainError } from '@/domain/quota';
import type { PolicyVersion } from '@/domain/types';

export async function GET(req: NextRequest) {
  try {
    const actor = await requireSessionActor();
    const { searchParams } = new URL(req.url);
    const siteId = searchParams.get('siteId');
    const page = Math.max(1, Number(searchParams.get('page') || 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || 25) || 25));
    const offset = (page - 1) * limit;

    const params: unknown[] = [];
    const where: string[] = [];

    // Buyers only see published/closed offers; supplier_officer/admin see own site drafts too
    if (actor.membership.role === 'buyer' || actor.membership.role === 'dispatcher') {
      where.push(`l.status IN ('published', 'closed')`);
    } else if (actor.membership.siteId) {
      params.push(actor.membership.siteId);
      where.push(`l.site_id = $${params.length}`);
    }

    if (siteId) {
      params.push(siteId);
      where.push(`l.site_id = $${params.length}`);
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const cacheKey = `listings:${actor.membership.role}:${actor.membership.siteId ?? 'all'}:${siteId ?? 'all'}:${page}:${limit}`;
    const payload = await getOrSetCache(cacheKey, 15_000, async () => {
      const [res, countRes] = await Promise.all([
        query<{
          id: string;
          site_id: string;
          site_name: string;
          grade: string;
          open_at: string;
          close_at: string;
          start_day: string;
          end_day: string;
          total_kg: string;
          approved_kg: string;
          status: string;
          policy_version: PolicyVersion;
          version: number;
        }>(
          `SELECT
             l.id, l.site_id, s.name AS site_name, l.grade,
             l.open_at, l.close_at, l.start_day::text, l.end_day::text,
             l.total_kg::text, l.approved_kg::text, l.status, l.policy_version, l.version
           FROM listings l
           JOIN sites s ON s.id = l.site_id
           ${whereClause}
           ORDER BY l.created_at DESC, l.id ASC
           LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
          [...params, limit, offset],
        ),
        query<{ total: number }>(
          `SELECT COUNT(*)::int AS total FROM listings l ${whereClause}`,
          params,
        ),
      ]);

      const items = res.rows.map((r) => {
        const totalKg = Number(r.total_kg);
        const approvedKg = Number(r.approved_kg);
        return {
          id: r.id,
          siteId: r.site_id,
          siteName: r.site_name,
          grade: r.grade,
          openAt: r.open_at,
          closeAt: r.close_at,
          startDay: r.start_day,
          endDay: r.end_day,
          totalKg,
          approvedKg,
          availableKg: totalKg - approvedKg,
          status: r.status,
          policyVersion: r.policy_version,
          version: r.version,
        };
      });

      const total = countRes.rows[0]?.total ?? items.length;
      const nextCursor =
        offset + items.length < total ? items[items.length - 1]?.id ?? null : null;
      return { items, nextCursor, page, limit, total };
    });

    return jsonOk(payload, 200, {
      'Cache-Control': 'private, max-age=15, stale-while-revalidate=60',
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requirePermission('supply.manage');
    const body = (await req.json()) as {
      siteId?: string;
      grade?: string;
      totalKg?: number;
      openAt?: string;
      closeAt?: string;
      startDay?: string;
      endDay?: string;
      policyVersion?: PolicyVersion;
    };

    const siteId = body.siteId || actor.membership.siteId;
    if (!siteId) {
      throw new DomainError('INVALID_SITE', 'siteId is required.', 422);
    }
    if (actor.membership.siteId && actor.membership.siteId !== siteId) {
      throw new DomainError('FORBIDDEN_SITE', 'Cannot create listing outside assigned site.', 403);
    }

    const totalKg = Number(body.totalKg);
    if (!Number.isSafeInteger(totalKg) || totalKg <= 0) {
      throw new DomainError('INVALID_QUANTITY', 'totalKg must be a positive integer.', 422);
    }
    if (!body.openAt || !body.closeAt || !body.startDay || !body.endDay) {
      throw new DomainError('MISSING_FIELDS', 'openAt, closeAt, startDay, and endDay are required.', 422);
    }
    assertIsoDate(body.startDay, 'startDay');
    assertIsoDate(body.endDay, 'endDay');
    if (body.startDay > body.endDay) {
      throw new DomainError('INVALID_RANGE', 'startDay must be on or before endDay.', 422);
    }
    if (new Date(body.openAt) >= new Date(body.closeAt)) {
      throw new DomainError('INVALID_WINDOW', 'openAt must be before closeAt.', 422);
    }

    const policyVersion: PolicyVersion =
      body.policyVersion === 'fixed_3d_v1' ? 'fixed_3d_v1' : 'rolling_3d_v1';

    const result = await runIdempotentCommand({
      actorId: actor.userId,
      route: 'POST /api/v1/listings',
      idempotencyKey: req.headers.get('idempotency-key'),
      body,
      execute: async (tx) => {
        const overlap = await tx.query<{ id: string }>(
          `SELECT id FROM listings
           WHERE site_id = $1 AND status IN ('draft', 'published')
             AND NOT (end_day < $2::date OR start_day > $3::date)
           LIMIT 1`,
          [siteId, body.startDay, body.endDay],
        );

        const inserted = await tx.query<{ id: string }>(
          `INSERT INTO listings (
             site_id, grade, open_at, close_at, start_day, end_day,
             total_kg, status, policy_version, created_by
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'draft', $8, $9)
           RETURNING id`,
          [
            siteId,
            body.grade?.trim() || 'G-11 Thermal Coal',
            body.openAt,
            body.closeAt,
            body.startDay,
            body.endDay,
            totalKg,
            policyVersion,
            actor.userId,
          ],
        );

        const listingId = inserted.rows[0]!.id;
        await tx.query(
          `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
           VALUES ($1, $2, 'listing.create_draft', 'listing', $3, $4::jsonb)`,
          [
            actor.userId,
            actor.membership.orgId,
            listingId,
            JSON.stringify({ totalKg, policyVersion, hasDateOverlap: Boolean(overlap.rows[0]) }),
          ],
        );

        return {
          status: 201,
          payload: {
            id: listingId,
            status: 'draft',
            overlapWarning: Boolean(overlap.rows[0]),
          },
        };
      },
    });

    invalidateCachePrefix('supply:');
    invalidateCachePrefix('listings:');
    invalidateCachePrefix('workspace:');
    return jsonOk(result.payload, result.status);
  } catch (err) {
    return jsonError(err);
  }
}
