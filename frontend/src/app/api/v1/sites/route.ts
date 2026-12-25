import { requireAnyPermission, requireSessionActor } from '@/server/auth';
import { invalidateCachePrefix } from '@/server/cache';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

const ALLOWED_TIMEZONES = new Set(['Asia/Kolkata', 'UTC']);

export async function GET() {
  try {
    await requireSessionActor();
    const res = await query<{
      id: string;
      supplier_id: string;
      supplier_name: string;
      name: string;
      code: string;
      timezone: string;
      created_at: string;
      listing_count: number;
      schedule_count: number;
    }>(
      `SELECT s.id,
              s.supplier_id,
              o.name AS supplier_name,
              s.name,
              s.code,
              s.timezone,
              s.created_at,
              COALESCE((SELECT COUNT(*) FROM listings l WHERE l.site_id = s.id), 0)::int AS listing_count,
              COALESCE((SELECT COUNT(*) FROM monthly_schedules ms WHERE ms.site_id = s.id), 0)::int AS schedule_count
       FROM sites s
       JOIN organisations o ON o.id = s.supplier_id
       ORDER BY s.name ASC`,
    );
    return jsonOk({ items: res.rows, asOf: new Date().toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireAnyPermission([
      'supply.manage',
      'settings.view',
      'roles.manage',
    ]);
    const body = await readJsonBody<{
      name?: string;
      code?: string;
      timezone?: string;
      supplierId?: string;
    }>(req);

    const name = body.name?.trim() ?? '';
    const code = (body.code?.trim() ?? '')
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    const timezone = ALLOWED_TIMEZONES.has(body.timezone ?? '')
      ? body.timezone!
      : 'Asia/Kolkata';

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
        'Site code must be 2–32 alphanumeric characters or hyphens (e.g. MCL-HIN-02).',
        422,
      );
    }

    // Resolve supplier organisation ID (explicit or actor's org if supplier, else primary supplier)
    let supplierId = body.supplierId?.trim() || '';
    if (!supplierId) {
      const orgCheck = await query<{ id: string; kind: string }>(
        `SELECT id, kind FROM organisations WHERE id = $1 LIMIT 1`,
        [actor.membership.orgId],
      );
      if (orgCheck.rows[0]?.kind === 'supplier') {
        supplierId = orgCheck.rows[0].id;
      } else {
        const primary = await query<{ id: string }>(
          `SELECT id FROM organisations WHERE kind = 'supplier' ORDER BY created_at ASC LIMIT 1`,
        );
        supplierId = primary.rows[0]?.id ?? actor.membership.orgId;
      }
    }

    const existing = await query<{ id: string }>(
      `SELECT id FROM sites WHERE UPPER(code) = $1 LIMIT 1`,
      [code],
    );
    if (existing.rows[0]) {
      throw new DomainError(
        'DUPLICATE_SITE_CODE',
        `A site with code "${code}" already exists.`,
        409,
      );
    }

    const inserted = await query<{
      id: string;
      supplier_id: string;
      name: string;
      code: string;
      timezone: string;
      created_at: string;
    }>(
      `INSERT INTO sites (supplier_id, name, code, timezone)
       VALUES ($1, $2, $3, $4)
       RETURNING id, supplier_id, name, code, timezone, created_at`,
      [supplierId, name, code, timezone],
    );

    const site = inserted.rows[0]!;

    void query(
      `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
       VALUES ($1, $2, 'site.create', 'site', $3, $4::jsonb)`,
      [
        actor.userId,
        actor.membership.orgId,
        site.id,
        JSON.stringify({ name: site.name, code: site.code, timezone: site.timezone }),
      ],
    ).catch(() => {});

    invalidateCachePrefix('master-options:');
    return jsonOk({ item: site }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
