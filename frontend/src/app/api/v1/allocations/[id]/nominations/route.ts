import { NextRequest } from 'next/server';
import { requirePermission } from '@/server/auth';
import { runIdempotentCommand } from '@/server/idempotency';
import { jsonError, jsonOk } from '@/server/http';
import { assertIsoDate, DomainError } from '@/domain/quota';
import { validateCarrierCapUpdate } from '@/domain/v3';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requirePermission('allocations.nominate');
    const { id: allocationId } = await context.params;
    const body = (await req.json()) as {
      carrierId?: string;
      validFrom?: string;
      validTo?: string;
      capKg?: number | string | null;
    };

    if (!body.carrierId || !body.validFrom || !body.validTo) {
      throw new DomainError('MISSING_FIELDS', 'carrierId, validFrom, and validTo are required.', 422);
    }
    assertIsoDate(body.validFrom, 'validFrom');
    assertIsoDate(body.validTo, 'validTo');
    if (body.validFrom > body.validTo) {
      throw new DomainError('INVALID_RANGE', 'validFrom must be on or before validTo.', 422);
    }

    const capKg =
      body.capKg !== undefined && body.capKg !== null && body.capKg !== ''
        ? Number(body.capKg)
        : null;

    const result = await runIdempotentCommand({
      actorId: actor.userId,
      route: `POST /api/v1/allocations/${allocationId}/nominations`,
      idempotencyKey: req.headers.get('idempotency-key'),
      body,
      execute: async (tx) => {
        const allocRes = await tx.query<{
          id: string;
          buyer_id: string;
          approved_kg: string;
          start_day: string;
          end_day: string;
        }>(
          `SELECT id, buyer_id, approved_kg::text, start_day::text, end_day::text FROM allocations WHERE id = $1 FOR UPDATE`,
          [allocationId],
        );
        const alloc = allocRes.rows[0];
        if (!alloc || alloc.buyer_id !== actor.membership.orgId) {
          throw new DomainError('NOT_FOUND', 'Allocation not found.', 404);
        }
        if (body.validFrom! < alloc.start_day || body.validTo! > alloc.end_day) {
          throw new DomainError(
            'NOMINATION_OUT_OF_PERIOD',
            `Nomination dates must stay within allocation window (${alloc.start_day} to ${alloc.end_day}).`,
            422,
          );
        }

        if (capKg !== null) {
          const existingRes = await tx.query<{
            id: string;
            carrier_id: string;
            cap_kg: string | null;
            held_kg: string;
            lifted_kg: string;
            active: boolean;
          }>(
            `SELECT id, carrier_id, cap_kg::text, held_kg::text, lifted_kg::text, active
             FROM nominations WHERE allocation_id = $1`,
            [allocationId],
          );
          validateCarrierCapUpdate({
            approvedKg: Number(alloc.approved_kg),
            existingNominations: existingRes.rows.map((r) => ({
              id: r.id,
              carrierId: r.carrier_id,
              capKg: r.cap_kg ? Number(r.cap_kg) : null,
              heldKg: Number(r.held_kg),
              liftedKg: Number(r.lifted_kg),
              active: r.active,
            })),
            newCapKg: capKg,
          });
        }

        const carrierRes = await tx.query<{ id: string }>(
          `SELECT id FROM organisations WHERE id = $1 AND kind = 'transporter' AND status = 'active'`,
          [body.carrierId],
        );
        if (!carrierRes.rows[0]) {
          throw new DomainError('INVALID_CARRIER', 'Active transporter organisation not found.', 404);
        }

        const inserted = await tx.query<{ id: string }>(
          `INSERT INTO nominations (allocation_id, carrier_id, valid_from, valid_to, cap_kg, active, created_by)
           VALUES ($1, $2, $3, $4, $5, true, $6)
           RETURNING id`,
          [allocationId, body.carrierId, body.validFrom, body.validTo, capKg, actor.userId],
        );

        const nominationId = inserted.rows[0]!.id;
        await tx.query(
          `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
           VALUES ($1, $2, 'allocation.nominate', 'nomination', $3, $4::jsonb)`,
          [
            actor.userId,
            actor.membership.orgId,
            nominationId,
            JSON.stringify({ allocationId, carrierId: body.carrierId, capKg }),
          ],
        );

        return {
          status: 201,
          payload: {
            nominationId,
            allocationId,
            carrierId: body.carrierId,
            capKg: capKg !== null ? String(capKg) : null,
          },
        };
      },
    });

    return jsonOk(result.payload, result.status);
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requirePermission('allocations.nominate');
    const { id: allocationId } = await context.params;
    const body = (await req.json()) as {
      nominationId?: string;
      capKg?: number | string;
    };

    if (!body.nominationId || body.capKg === undefined) {
      throw new DomainError('MISSING_FIELDS', 'nominationId and capKg are required.', 422);
    }
    const newCapKg = Number(body.capKg);

    const { withTransaction } = await import('@/server/db');
    const updated = await withTransaction(async (tx) => {
      const allocRes = await tx.query<{ id: string; buyer_id: string; approved_kg: string }>(
        `SELECT id, buyer_id, approved_kg::text FROM allocations WHERE id = $1 FOR UPDATE`,
        [allocationId],
      );
      const alloc = allocRes.rows[0];
      if (!alloc || (actor.membership.role !== 'administrator' && alloc.buyer_id !== actor.membership.orgId)) {
        throw new DomainError('NOT_FOUND', 'Allocation not found.', 404);
      }

      const existingRes = await tx.query<{
        id: string;
        carrier_id: string;
        cap_kg: string | null;
        held_kg: string;
        lifted_kg: string;
        active: boolean;
      }>(
        `SELECT id, carrier_id, cap_kg::text, held_kg::text, lifted_kg::text, active
         FROM nominations WHERE allocation_id = $1`,
        [allocationId],
      );

      const target = existingRes.rows.find((r) => r.id === body.nominationId);
      if (!target) {
        throw new DomainError('NOT_FOUND', 'Nomination not found.', 404);
      }

      const check = validateCarrierCapUpdate({
        approvedKg: Number(alloc.approved_kg),
        existingNominations: existingRes.rows.map((r) => ({
          id: r.id,
          carrierId: r.carrier_id,
          capKg: r.cap_kg ? Number(r.cap_kg) : null,
          heldKg: Number(r.held_kg),
          liftedKg: Number(r.lifted_kg),
          active: r.active,
        })),
        targetNominationId: target.id,
        newCapKg,
        heldKg: Number(target.held_kg),
        liftedKg: Number(target.lifted_kg),
      });

      await tx.query(
        `UPDATE nominations SET cap_kg = $1, version = version + 1 WHERE id = $2`,
        [newCapKg, target.id],
      );

      return {
        nominationId: target.id,
        capKg: String(newCapKg),
        unassignedAfterKg: String(check.unassignedAfterKg),
      };
    });

    return jsonOk(updated);
  } catch (err) {
    return jsonError(err);
  }
}
