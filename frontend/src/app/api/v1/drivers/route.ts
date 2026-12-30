import crypto from 'node:crypto';
import { hasAnyPermission, requireAnyPermission } from '@/server/auth';
import { invalidateCachePrefix } from '@/server/cache';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';
import { maskContact } from '@/domain/format';

export async function GET() {
  try {
    const actor = await requireAnyPermission([
      'fleet.manage',
      'queue.decide',
      'gate.admit',
      'roles.manage',
    ]);
    const isDispatcher = actor.membership.role === 'dispatcher';
    const canSeeContact =
      isDispatcher || hasAnyPermission(actor, ['roles.manage', 'settings.manage']);
    const res = await query<{
      id: string;
      carrier_id: string;
      carrier_name: string;
      driver_code: string;
      full_name: string;
      contact_ref: string;
      user_id: string | null;
      active: boolean;
      trip_count: number;
      queue_count: number;
    }>(
      `SELECT d.id, d.carrier_id, o.name AS carrier_name, d.driver_code, d.full_name,
              d.contact_ref, d.user_id, d.active,
              COALESCE((SELECT COUNT(*) FROM trips t WHERE t.driver_id = d.id), 0)::int AS trip_count,
              COALESCE((SELECT COUNT(*) FROM queue_entries qe WHERE qe.driver_id = d.id), 0)::int AS queue_count
       FROM drivers d
       JOIN organisations o ON o.id = d.carrier_id
       ${isDispatcher ? 'WHERE d.carrier_id = $1' : ''}
       ORDER BY d.full_name ASC`,
      isDispatcher ? [actor.membership.orgId] : [],
    );
    return jsonOk({
      items: res.rows.map((r) => ({
        ...r,
        contact_ref: canSeeContact ? r.contact_ref : maskContact(r.contact_ref),
      })),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireAnyPermission(['fleet.manage', 'queue.decide', 'roles.manage']);
    const body = await readJsonBody<{
      carrierId?: string;
      fullName?: string;
      driverCode?: string;
      contactRef?: string;
    }>(req);

    const carrierId =
      actor.membership.role === 'dispatcher'
        ? actor.membership.orgId
        : body.carrierId?.trim() || actor.membership.orgId;
    const fullName = body.fullName?.trim() || '';
    const driverCode =
      body.driverCode?.trim().toUpperCase() || `DRV-${crypto.randomInt(1000, 9999)}`;
    const contactRef = body.contactRef?.trim() || '';

    if (fullName.length < 2) {
      throw new DomainError('INVALID_NAME', 'Driver name must be at least 2 characters.', 422);
    }
    if (!contactRef) {
      throw new DomainError('INVALID_CONTACT', 'Contact number/reference is required.', 422);
    }

    const dup = await query<{ id: string }>(
      `SELECT id FROM drivers WHERE driver_code = $1 LIMIT 1`,
      [driverCode],
    );
    if (dup.rows[0]) {
      throw new DomainError('DUPLICATE_CODE', `Driver code "${driverCode}" already exists.`, 409);
    }

    const ins = await query(
      `INSERT INTO drivers (carrier_id, driver_code, full_name, contact_ref, active)
       VALUES ($1, $2, $3, $4, true)
       RETURNING id, driver_code, full_name, contact_ref, active`,
      [carrierId, driverCode, fullName, contactRef],
    );

    invalidateCachePrefix('master-options:');
    return jsonOk({ item: ins.rows[0] }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
