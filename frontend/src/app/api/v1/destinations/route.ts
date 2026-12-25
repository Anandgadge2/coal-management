import { requireAnyPermission, requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function GET() {
  try {
    const actor = await requireSessionActor();
    const isBuyer = actor.membership.role === 'buyer';
    const res = await query(
      `SELECT d.id, d.buyer_id, o.name AS buyer_name, d.name, d.address, d.district_code, d.active, d.created_at
       FROM destinations d
       JOIN organisations o ON o.id = d.buyer_id
       ${isBuyer ? `WHERE d.buyer_id = $1` : ''}
       ORDER BY d.name ASC`,
      isBuyer ? [actor.membership.orgId] : [],
    );
    return jsonOk({ items: res.rows, asOf: new Date().toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireAnyPermission(['allocations.nominate', 'offers.view', 'queue.decide', 'roles.manage']);
    const body = await readJsonBody<{
      name?: string;
      address?: string;
      districtCode?: string;
      buyerId?: string;
    }>(req);

    const name = body.name?.trim();
    const address = body.address?.trim();
    const buyerId = actor.membership.role === 'buyer' ? actor.membership.orgId : body.buyerId || actor.membership.orgId;

    if (!name || !address) {
      throw new DomainError('INVALID_INPUT', 'Destination name and address are required.', 422);
    }

    const res = await query<{ id: string }>(
      `INSERT INTO destinations (buyer_id, name, address, district_code, active)
       VALUES ($1, $2, $3, $4, true)
       RETURNING id`,
      [buyerId, name, address, body.districtCode?.trim().toUpperCase() || null],
    );
    const row = res.rows[0];
    if (!row) throw new DomainError('INTERNAL_ERROR', 'Failed to create destination.', 500);
    return jsonOk({ id: row.id, name }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
