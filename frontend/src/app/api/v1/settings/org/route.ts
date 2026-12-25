import { NextRequest } from 'next/server';
import { query } from '@/server/db';
import { requireAnyPermission, requireSessionActor } from '@/server/auth';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function GET() {
  try {
    const actor = await requireSessionActor();
    const res = await query<{
      org_id: string;
      gps_enabled: boolean;
      finance_enabled: boolean;
      max_vehicles: number | null;
      max_drivers: number | null;
      max_trips_daily: number | null;
      quota_timezone: string;
      revision: number;
      effective_at: string;
    }>(
      `SELECT org_id, gps_enabled, finance_enabled, max_vehicles, max_drivers, max_trips_daily, quota_timezone, revision, effective_at
       FROM org_settings
       WHERE org_id = $1`,
      [actor.membership.orgId],
    );

    const row = res.rows[0];
    return jsonOk({
      orgId: actor.membership.orgId,
      gpsEnabled: row?.gps_enabled ?? false,
      financeEnabled: row?.finance_enabled ?? false,
      maxVehicles: row?.max_vehicles ?? null,
      maxDrivers: row?.max_drivers ?? null,
      maxTripsDaily: row?.max_trips_daily ?? null,
      quotaTimezone: row?.quota_timezone ?? 'Asia/Kolkata',
      revision: row?.revision ?? 1,
      effectiveAt: row?.effective_at ?? new Date().toISOString(),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const actor = await requireAnyPermission(['settings.view', 'roles.manage']);
    const body = await readJsonBody<{
      gpsEnabled?: boolean;
      financeEnabled?: boolean;
      maxVehicles?: number | null;
      maxDrivers?: number | null;
      maxTripsDaily?: number | null;
      quotaTimezone?: string;
    }>(req);

    for (const [k, v] of [
      ['maxVehicles', body.maxVehicles],
      ['maxDrivers', body.maxDrivers],
      ['maxTripsDaily', body.maxTripsDaily],
    ] as const) {
      if (v !== undefined && v !== null && (!Number.isInteger(v) || v <= 0)) {
        throw new DomainError('INVALID_LIMIT', `${k} must be a positive integer or null.`, 422);
      }
    }

    const res = await query<{
      org_id: string;
      gps_enabled: boolean;
      finance_enabled: boolean;
      max_vehicles: number | null;
      max_drivers: number | null;
      max_trips_daily: number | null;
      quota_timezone: string;
      revision: number;
      effective_at: string;
    }>(
      `INSERT INTO org_settings
         (org_id, gps_enabled, finance_enabled, max_vehicles, max_drivers, max_trips_daily, quota_timezone, revision, effective_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 1, now(), now())
       ON CONFLICT (org_id)
       DO UPDATE SET
         gps_enabled = EXCLUDED.gps_enabled,
         finance_enabled = EXCLUDED.finance_enabled,
         max_vehicles = EXCLUDED.max_vehicles,
         max_drivers = EXCLUDED.max_drivers,
         max_trips_daily = EXCLUDED.max_trips_daily,
         quota_timezone = EXCLUDED.quota_timezone,
         revision = org_settings.revision + 1,
         effective_at = now(),
         updated_at = now()
       RETURNING org_id, gps_enabled, finance_enabled, max_vehicles, max_drivers, max_trips_daily, quota_timezone, revision, effective_at`,
      [
        actor.membership.orgId,
        Boolean(body.gpsEnabled),
        Boolean(body.financeEnabled),
        body.maxVehicles ?? null,
        body.maxDrivers ?? null,
        body.maxTripsDaily ?? null,
        body.quotaTimezone ?? 'Asia/Kolkata',
      ],
    );

    const row = res.rows[0]!;
    return jsonOk({
      orgId: row.org_id,
      gpsEnabled: row.gps_enabled,
      financeEnabled: row.finance_enabled,
      maxVehicles: row.max_vehicles,
      maxDrivers: row.max_drivers,
      maxTripsDaily: row.max_trips_daily,
      quotaTimezone: row.quota_timezone,
      revision: row.revision,
      effectiveAt: row.effective_at,
    });
  } catch (err) {
    return jsonError(err);
  }
}
