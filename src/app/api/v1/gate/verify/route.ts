import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { jsonError, jsonOk } from '@/server/http';
import { DomainError, getSiteToday, summarizeAllocation } from '@/domain/quota';
import { maskContact } from '@/domain/format';
import type { BucketInput } from '@/domain/types';

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(['gate_officer', 'supervisor']);
    const body = (await req.json()) as {
      tokenOrRef?: string;
      gateId?: string;
    };

    const raw = body.tokenOrRef?.trim();
    if (!raw) {
      throw new DomainError('INVALID_INPUT', 'Provide a QR token or short reference.', 422);
    }

    const digest = crypto.createHash('sha256').update(raw).digest('hex');
    const upperRef = raw.toUpperCase();

    const passRes = await query<{
      pass_id: string;
      short_ref: string;
      expires_at: string;
      revoked_at: string | null;
      revoke_reason: string | null;
      consumed_at: string | null;
      trip_id: string;
      allocation_id: string;
      site_id: string;
      site_name: string;
      timezone: string;
      planned_kg: string;
      service_day: string;
      trip_state: string;
      plate: string;
      normalised_plate: string;
      driver_name: string;
      driver_code: string;
      contact_ref: string;
      buyer_name: string;
      carrier_name: string;
      frozen: boolean;
    }>(
      `SELECT
         p.id AS pass_id, p.short_ref, p.expires_at, p.revoked_at, p.revoke_reason, p.consumed_at,
         t.id AS trip_id, t.allocation_id, t.site_id, s.name AS site_name, s.timezone,
         t.planned_kg::text, t.service_day::text, t.state AS trip_state,
         v.plate, v.normalised_plate,
         d.full_name AS driver_name, d.driver_code, d.contact_ref,
         bo.name AS buyer_name, co.name AS carrier_name,
         a.frozen
       FROM passes p
       JOIN trips t ON t.id = p.trip_id
       JOIN sites s ON s.id = t.site_id
       JOIN allocations a ON a.id = t.allocation_id
       JOIN organisations bo ON bo.id = a.buyer_id
       JOIN nominations n ON n.id = t.nomination_id
       JOIN organisations co ON co.id = n.carrier_id
       JOIN vehicles v ON v.id = t.vehicle_id
       JOIN drivers d ON d.id = t.driver_id
       WHERE p.token_digest = $1 OR upper(p.short_ref) = $2
       LIMIT 1`,
      [digest, upperRef],
    );

    const row = passRes.rows[0];
    if (!row) {
      throw new DomainError('PASS_NOT_FOUND', 'No trip pass matches that reference or QR.', 404);
    }

    if (actor.membership.siteId && actor.membership.siteId !== row.site_id) {
      return jsonOk({
        decision: 'DENIED',
        reason: `Wrong site: pass is issued for ${row.site_name}.`,
        tripId: row.trip_id,
        passId: row.pass_id,
        shortRef: row.short_ref,
        plate: row.plate,
        maskedIdentity: {
          driverName: row.driver_name,
          driverCode: row.driver_code,
          maskedContact: maskContact(row.contact_ref),
          carrierName: row.carrier_name,
          buyerName: row.buyer_name,
        },
        plannedKg: Number(row.planned_kg),
        freeKg: 0,
      });
    }

    const bucketRes = await query<{
      id: string;
      service_day: string;
      expires_on: string;
      released_kg: string;
      held_kg: string;
      lifted_kg: string;
      expired_kg: string;
    }>(
      `SELECT id, service_day::text, expires_on::text, released_kg::text, held_kg::text, lifted_kg::text, expired_kg::text
       FROM buckets WHERE allocation_id = $1 ORDER BY service_day ASC`,
      [row.allocation_id],
    );
    const buckets: BucketInput[] = bucketRes.rows.map((b) => ({
      id: b.id,
      serviceDay: b.service_day,
      expiresOn: b.expires_on,
      releasedKg: Number(b.released_kg),
      heldKg: Number(b.held_kg),
      liftedKg: Number(b.lifted_kg),
      expiredKg: Number(b.expired_kg),
    }));

    const asOfDay = getSiteToday(new Date(), row.timezone || 'Asia/Kolkata');
    const summary = summarizeAllocation(buckets, asOfDay, row.frozen);
    const plannedKg = Number(row.planned_kg);

    let decision: 'READY_TO_ADMIT' | 'DENIED' = 'READY_TO_ADMIT';
    let reason = 'Pass valid. Verify physical plate and driver before admission.';

    if (row.revoked_at) {
      decision = 'DENIED';
      reason = `Pass revoked: ${row.revoke_reason || 'Replaced or cancelled'}.`;
    } else if (row.consumed_at) {
      decision = 'DENIED';
      reason = 'Pass already consumed for an admitted visit.';
    } else if (new Date(row.expires_at).getTime() < Date.now()) {
      decision = 'DENIED';
      reason = 'Pass has expired.';
    } else if (summary.frozenByMidnightVisit) {
      decision = 'DENIED';
      reason = 'Allocation frozen due to unresolved midnight visit. Escalate to supervisor.';
    } else if (summary.freeKg < plannedKg) {
      decision = 'DENIED';
      reason = `Only ${(summary.freeKg / 1000).toLocaleString('en-IN')} t available. Reduce the planned load.`;
    }

    return jsonOk({
      decision,
      reason,
      tripId: row.trip_id,
      passId: row.pass_id,
      shortRef: row.short_ref,
      siteName: row.site_name,
      plate: row.plate,
      normalisedPlate: row.normalised_plate,
      serviceDay: row.service_day,
      plannedKg,
      freeKg: summary.freeKg,
      maskedIdentity: {
        driverName: row.driver_name,
        driverCode: row.driver_code,
        maskedContact: maskContact(row.contact_ref),
        carrierName: row.carrier_name,
        buyerName: row.buyer_name,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
