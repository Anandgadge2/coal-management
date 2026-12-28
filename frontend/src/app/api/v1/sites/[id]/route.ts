import { requireAnyPermission } from '@/server/auth';
import { invalidateCachePrefix } from '@/server/cache';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

const ALLOWED_TIMEZONES = new Set(['Asia/Kolkata', 'UTC']);

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission([
      'supply.manage',
      'settings.view',
      'roles.manage',
    ]);
    const { id } = await context.params;
    const body = await readJsonBody<{
      name?: string;
      code?: string;
      timezone?: string;
    }>(req);

    const existing = await query<{
      id: string;
      name: string;
      code: string;
      timezone: string;
    }>(`SELECT id, name, code, timezone FROM sites WHERE id = $1 LIMIT 1`, [id]);

    const current = existing.rows[0];
    if (!current) {
      throw new DomainError('NOT_FOUND', 'Site not found.', 404);
    }

    const name = body.name !== undefined ? body.name.trim() : current.name;
    const code =
      body.code !== undefined
        ? body.code
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9-]/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '')
        : current.code;
    const timezone =
      body.timezone !== undefined
        ? ALLOWED_TIMEZONES.has(body.timezone)
          ? body.timezone
          : current.timezone
        : current.timezone;

    if (name.length < 3 || name.length > 120) {
      throw new DomainError(
        'INVALID_NAME',
        'Site name must be between 3 and 120 characters.',
        422,
      );
    }
    if (code.length < 2 || code.length > 32) {
      throw new DomainError(
        'INVALID_CODE',
        'Site code must be 2–32 alphanumeric characters or hyphens.',
        422,
      );
    }

    if (code.toUpperCase() !== current.code.toUpperCase()) {
      const dup = await query<{ id: string }>(
        `SELECT id FROM sites WHERE UPPER(code) = $1 AND id <> $2 LIMIT 1`,
        [code.toUpperCase(), id],
      );
      if (dup.rows[0]) {
        throw new DomainError(
          'DUPLICATE_SITE_CODE',
          `Another site with code "${code}" already exists.`,
          409,
        );
      }
    }

    const updated = await query<{
      id: string;
      supplier_id: string;
      name: string;
      code: string;
      timezone: string;
    }>(
      `UPDATE sites
       SET name = $1, code = $2, timezone = $3
       WHERE id = $4
       RETURNING id, supplier_id, name, code, timezone`,
      [name, code, timezone, id],
    );

    const site = updated.rows[0]!;
    void query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, 'site.update', 'site', $3, $4::jsonb)`,
      [
        actor.userId,
        actor.membership.orgId,
        site.id,
        JSON.stringify({ name: site.name, code: site.code, timezone: site.timezone }),
      ],
    ).catch(() => {});

    invalidateCachePrefix('master-options:');
    invalidateCachePrefix('supply:');
    invalidateCachePrefix('listings:');
    return jsonOk({ item: site });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission([
      'supply.manage',
      'settings.view',
      'roles.manage',
    ]);
    const { id } = await context.params;

    const counts = await query<{
      name: string;
      code: string;
      listing_count: number;
      schedule_count: number;
    }>(
      `SELECT s.name,
              s.code,
              COALESCE((SELECT COUNT(*) FROM listings l WHERE l.site_id = s.id), 0)::int AS listing_count,
              COALESCE((SELECT COUNT(*) FROM monthly_schedules ms WHERE ms.site_id = s.id), 0)::int AS schedule_count
       FROM sites s
       WHERE s.id = $1
       LIMIT 1`,
      [id],
    );

    const site = counts.rows[0];
    if (!site) {
      throw new DomainError('NOT_FOUND', 'Site not found.', 404);
    }

    if (site.listing_count > 0 || site.schedule_count > 0) {
      throw new DomainError(
        'SITE_IN_USE',
        `Cannot delete "${site.name}" because it has ${site.listing_count} listing(s) and ${site.schedule_count} schedule(s) linked to it.`,
        409,
      );
    }

    await query(`DELETE FROM sites WHERE id = $1`, [id]);

    void query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, 'site.delete', 'site', $3, $4::jsonb)`,
      [
        actor.userId,
        actor.membership.orgId,
        id,
        JSON.stringify({ name: site.name, code: site.code }),
      ],
    ).catch(() => {});

    invalidateCachePrefix('master-options:');
    invalidateCachePrefix('supply:');
    invalidateCachePrefix('listings:');
    return jsonOk({ deleted: true, id });
  } catch (err) {
    return jsonError(err);
  }
}
