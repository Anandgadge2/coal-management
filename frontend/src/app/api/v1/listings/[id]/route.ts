import { requirePermission } from '@/server/auth';
import { invalidateCachePrefix } from '@/server/cache';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { assertIsoDate, DomainError } from '@/domain/quota';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requirePermission('supply.manage');
    const { id } = await context.params;
    const body = await readJsonBody<{
      grade?: string;
      totalKg?: number;
      startDay?: string;
      endDay?: string;
      openAt?: string;
      closeAt?: string;
      policyVersion?: 'rolling_3d_v1' | 'fixed_3d_v1';
    }>(req);

    const existing = await query<{
      id: string;
      site_id: string;
      grade: string;
      total_kg: string;
      approved_kg: string;
      start_day: string;
      end_day: string;
      open_at: string;
      close_at: string;
      policy_version: string;
      status: string;
    }>(
      `SELECT id, site_id, grade, total_kg::text, approved_kg::text,
              start_day::text, end_day::text, open_at, close_at, policy_version, status
       FROM listings WHERE id = $1 LIMIT 1`,
      [id],
    );
    const current = existing.rows[0];
    if (!current) {
      throw new DomainError('NOT_FOUND', 'Listing not found.', 404);
    }
    if (actor.membership.siteId && actor.membership.siteId !== current.site_id) {
      throw new DomainError('FORBIDDEN_SITE', 'Cannot edit listing outside assigned site.', 403);
    }

    const grade = body.grade !== undefined ? body.grade.trim() : current.grade;
    const totalKg = body.totalKg !== undefined ? Number(body.totalKg) : Number(current.total_kg);
    const startDay = body.startDay !== undefined ? body.startDay : current.start_day;
    const endDay = body.endDay !== undefined ? body.endDay : current.end_day;
    const openAt = body.openAt !== undefined ? body.openAt : current.open_at;
    const closeAt = body.closeAt !== undefined ? body.closeAt : current.close_at;
    const policyVersion =
      body.policyVersion !== undefined
        ? body.policyVersion === 'fixed_3d_v1'
          ? 'fixed_3d_v1'
          : 'rolling_3d_v1'
        : current.policy_version;

    if (!grade) {
      throw new DomainError('INVALID_INPUT', 'Coal grade is required.', 422);
    }
    if (!Number.isSafeInteger(totalKg) || totalKg <= 0) {
      throw new DomainError('INVALID_QUANTITY', 'totalKg must be a positive integer.', 422);
    }
    if (totalKg < Number(current.approved_kg)) {
      throw new DomainError(
        'BELOW_APPROVED',
        'Total quantity cannot be less than already approved tonnage.',
        409,
      );
    }
    assertIsoDate(startDay, 'startDay');
    assertIsoDate(endDay, 'endDay');
    if (startDay > endDay) {
      throw new DomainError('INVALID_RANGE', 'startDay must be on or before endDay.', 422);
    }

    const updated = await query(
      `UPDATE listings
       SET grade = $1, total_kg = $2, start_day = $3, end_day = $4,
           open_at = $5, close_at = $6, policy_version = $7, version = version + 1
       WHERE id = $8
       RETURNING id, grade, total_kg::text, start_day::text, end_day::text, policy_version, status, version`,
      [grade, totalKg, startDay, endDay, openAt, closeAt, policyVersion, id],
    );

    void query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, 'listing.update', 'listing', $3, $4::jsonb)`,
      [actor.userId, actor.membership.orgId, id, JSON.stringify({ grade, totalKg, startDay, endDay })],
    ).catch(() => {});

    invalidateCachePrefix('supply:');
    invalidateCachePrefix('listings:');
    invalidateCachePrefix('workspace:');
    return jsonOk({ item: updated.rows[0] });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requirePermission('supply.manage');
    const { id } = await context.params;

    const existing = await query<{
      id: string;
      site_id: string;
      grade: string;
      status: string;
      approved_kg: string;
      request_count: number;
    }>(
      `SELECT l.id, l.site_id, l.grade, l.status, l.approved_kg::text,
              COALESCE((SELECT COUNT(*) FROM requests r WHERE r.listing_id = l.id), 0)::int AS request_count
       FROM listings l
       WHERE l.id = $1
       LIMIT 1`,
      [id],
    );
    const current = existing.rows[0];
    if (!current) {
      throw new DomainError('NOT_FOUND', 'Listing not found.', 404);
    }
    if (actor.membership.siteId && actor.membership.siteId !== current.site_id) {
      throw new DomainError('FORBIDDEN_SITE', 'Cannot delete listing outside assigned site.', 403);
    }
    if (Number(current.approved_kg) > 0 || current.request_count > 0) {
      throw new DomainError(
        'LISTING_IN_USE',
        `Cannot delete "${current.grade}" because it has ${current.request_count} buyer request(s) linked to it.`,
        409,
      );
    }

    await query(`DELETE FROM listings WHERE id = $1`, [id]);

    void query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, 'listing.delete', 'listing', $3, $4::jsonb)`,
      [actor.userId, actor.membership.orgId, id, JSON.stringify({ grade: current.grade, status: current.status })],
    ).catch(() => {});

    invalidateCachePrefix('supply:');
    invalidateCachePrefix('listings:');
    invalidateCachePrefix('workspace:');
    return jsonOk({ deleted: true, id });
  } catch (err) {
    return jsonError(err);
  }
}
