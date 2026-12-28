import { requireAnyPermission } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAnyPermission([
      'allocations.nominate',
      'offers.view',
      'queue.decide',
      'roles.manage',
    ]);
    const { id } = await context.params;
    const body = await readJsonBody<{
      name?: string;
      address?: string;
      districtCode?: string | null;
      active?: boolean;
    }>(req);

    const existing = await query<{
      id: string;
      buyer_id: string;
      name: string;
      address: string;
      district_code: string | null;
      active: boolean;
    }>(
      `SELECT id, buyer_id, name, address, district_code, active
       FROM destinations WHERE id = $1 LIMIT 1`,
      [id],
    );
    const current = existing.rows[0];
    if (!current) {
      throw new DomainError('NOT_FOUND', 'Destination not found.', 404);
    }
    if (
      actor.membership.role === 'buyer' &&
      current.buyer_id !== actor.membership.orgId
    ) {
      throw new DomainError('FORBIDDEN', 'You can only edit your own destinations.', 403);
    }

    const name = body.name !== undefined ? body.name.trim() : current.name;
    const address = body.address !== undefined ? body.address.trim() : current.address;
    const districtCode =
      body.districtCode !== undefined
        ? body.districtCode?.trim().toUpperCase() || null
        : current.district_code;
    const active = body.active !== undefined ? Boolean(body.active) : current.active;

    if (!name || !address) {
      throw new DomainError('INVALID_INPUT', 'Destination name and address are required.', 422);
    }

    const updated = await query(
      `UPDATE destinations
       SET name = $1, address = $2, district_code = $3, active = $4
       WHERE id = $5
       RETURNING id, buyer_id, name, address, district_code, active`,
      [name, address, districtCode, active, id],
    );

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
    const actor = await requireAnyPermission([
      'allocations.nominate',
      'offers.view',
      'queue.decide',
      'roles.manage',
    ]);
    const { id } = await context.params;

    const existing = await query<{
      id: string;
      buyer_id: string;
      name: string;
      booking_count: number;
    }>(
      `SELECT d.id, d.buyer_id, d.name,
              COALESCE((SELECT COUNT(*) FROM transport_bookings tb WHERE tb.destination_id = d.id), 0)::int AS booking_count
       FROM destinations d
       WHERE d.id = $1
       LIMIT 1`,
      [id],
    );
    const current = existing.rows[0];
    if (!current) {
      throw new DomainError('NOT_FOUND', 'Destination not found.', 404);
    }
    if (
      actor.membership.role === 'buyer' &&
      current.buyer_id !== actor.membership.orgId
    ) {
      throw new DomainError('FORBIDDEN', 'You can only delete your own destinations.', 403);
    }
    if (current.booking_count > 0) {
      throw new DomainError(
        'DESTINATION_IN_USE',
        `Cannot delete "${current.name}" because it is referenced by ${current.booking_count} transport booking(s).`,
        409,
      );
    }

    await query(`DELETE FROM destinations WHERE id = $1`, [id]);
    return jsonOk({ deleted: true, id });
  } catch (err) {
    return jsonError(err);
  }
}
