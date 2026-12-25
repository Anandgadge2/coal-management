import crypto from 'node:crypto';
import { requireAnyPermission, requireSessionActor } from '@/server/auth';
import { query, withTransaction } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';
import { estimateTrips } from '@/domain/fifo';

export async function GET(req: Request) {
  try {
    const actor = await requireSessionActor();
    const url = new URL(req.url);
    const statusFilter = url.searchParams.get('status');

    const params: unknown[] = [];
    const where: string[] = [];

    if (actor.membership.role === 'buyer') {
      params.push(actor.membership.orgId);
      where.push(`r.buyer_id = $${params.length}`);
    }
    if (statusFilter) {
      params.push(statusFilter);
      where.push(`tb.status = $${params.length}`);
    }

    const sql = `
      SELECT tb.id, tb.reference, tb.allocation_id, tb.association_org_id,
             ao.name AS association_name,
             tb.destination_id, d.name AS destination_name,
             tb.point_pool_id, tb.requested_kg::text,
             tb.preferred_payload_kg::text,
             tb.from_day, tb.to_day, tb.contact_ref, tb.instructions,
             tb.status, tb.review_reason, tb.opened_at, tb.created_at,
             s.name AS site_name,
             COALESCE(SUM(a.planned_kg) FILTER (WHERE a.state IN ('active', 'arrived', 'admitted')), 0)::text AS assigned_kg
      FROM transport_bookings tb
      JOIN allocations al ON al.id = tb.allocation_id
      JOIN requests r ON r.id = al.request_id
      JOIN listings l ON l.id = r.listing_id
      JOIN sites s ON s.id = l.site_id
      JOIN organisations ao ON ao.id = tb.association_org_id
      JOIN destinations d ON d.id = tb.destination_id
      LEFT JOIN assignments a ON a.booking_id = tb.id
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      GROUP BY tb.id, ao.name, d.name, s.name
      ORDER BY tb.created_at DESC
      LIMIT 100`;

    const res = await query(sql, params);
    return jsonOk({ items: res.rows, asOf: new Date().toISOString() });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireAnyPermission(['allocations.nominate', 'offers.view', 'roles.manage']);
    const body = await readJsonBody<{
      allocationId?: string;
      associationOrgId?: string;
      destinationId?: string;
      requestedKg?: string | number;
      preferredPayloadKg?: string | number;
      fromDay?: string;
      toDay?: string;
      contactRef?: string;
      instructions?: string;
    }>(req);

    const requestedKg = Number(body.requestedKg);
    const payloadKg = body.preferredPayloadKg ? Number(body.preferredPayloadKg) : 25_000;

    if (!body.allocationId || !body.associationOrgId || !body.destinationId || !body.fromDay || !body.toDay || !body.contactRef?.trim()) {
      throw new DomainError(
        'INVALID_INPUT',
        'allocationId, associationOrgId, destinationId, fromDay, toDay, and contactRef are required.',
        422,
      );
    }

    const est = estimateTrips(requestedKg, payloadKg);

    const created = await withTransaction(async (tx) => {
      const allocRes = await tx.query<{ id: string; approved_kg: string; buyer_id: string }>(
        `SELECT al.id, al.approved_kg::text, r.buyer_id
         FROM allocations al
         JOIN requests r ON r.id = al.request_id
         WHERE al.id = $1
         FOR UPDATE`,
        [body.allocationId],
      );
      const alloc = allocRes.rows[0];
      if (!alloc) throw new DomainError('NOT_FOUND', 'Allocation not found.', 404);
      if (actor.membership.role === 'buyer' && alloc.buyer_id !== actor.membership.orgId) {
        throw new DomainError('FORBIDDEN', 'Allocation belongs to another buyer organisation.', 403);
      }

      const reference = `TB-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const ins = await tx.query<{ id: string }>(
        `INSERT INTO transport_bookings
          (reference, allocation_id, association_org_id, destination_id, requested_kg,
           preferred_payload_kg, from_day, to_day, contact_ref, instructions, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7::date, $8::date, $9, $10, 'pending_review')
         RETURNING id`,
        [
          reference,
          body.allocationId,
          body.associationOrgId,
          body.destinationId,
          String(requestedKg),
          String(payloadKg),
          body.fromDay,
          body.toDay,
          body.contactRef!.trim(),
          body.instructions?.trim() || null,
        ],
      );

      const insertedBooking = ins.rows[0];
      if (!insertedBooking) throw new DomainError('INTERNAL_ERROR', 'Failed to create booking.', 500);

      await tx.query(
        `INSERT INTO booking_movements (booking_id, from_state, to_state, kg, command_id, line_no)
         VALUES ($1, 'allocation', 'unassigned', $2, $3, 1)`,
        [insertedBooking.id, String(requestedKg), `bk-${insertedBooking.id}`],
      );

      return { id: insertedBooking.id, reference, estimatedTrips: est.tripCount, finalLoadKg: String(est.finalLoadKg) };
    });

    return jsonOk(created, 201);
  } catch (err) {
    return jsonError(err);
  }
}
