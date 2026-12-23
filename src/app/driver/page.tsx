import { redirect } from 'next/navigation';
import QRCode from 'qrcode';
import { requireSessionActor } from '@/server/auth';
import { query } from '@/server/db';
import { AppShell } from '@/components/AppShell';
import { DriverClient } from './DriverClient';

export const dynamic = 'force-dynamic';

export default async function DriverPage() {
  const actor = await requireSessionActor(['driver']).catch(() => null);
  if (!actor) redirect('/login');

  const isAdmin = actor.membership.role === 'administrator';
  const tripsRes = await query<{
    id: string;
    plate: string;
    site_name: string;
    buyer_name: string;
    planned_kg: string;
    service_day: string;
    state: string;
    short_ref: string | null;
    expires_at: string | null;
    revoked_at: string | null;
    revoke_reason: string | null;
    consumed_at: string | null;
  }>(
    `SELECT t.id, v.plate, s.name AS site_name, bo.name AS buyer_name,
            t.planned_kg::text, t.service_day::text, t.state,
            p.short_ref, p.expires_at, p.revoked_at, p.revoke_reason, p.consumed_at
     FROM trips t
     JOIN drivers d ON d.id = t.driver_id
     JOIN vehicles v ON v.id = t.vehicle_id
     JOIN sites s ON s.id = t.site_id
     JOIN allocations a ON a.id = t.allocation_id
     JOIN organisations bo ON bo.id = a.buyer_id
     LEFT JOIN LATERAL (
       SELECT short_ref, expires_at, revoked_at, revoke_reason, consumed_at
       FROM passes WHERE trip_id = t.id ORDER BY created_at DESC LIMIT 1
     ) p ON true
     ${isAdmin ? '' : 'WHERE d.user_id = $1'}
     ORDER BY t.created_at DESC`,
    isAdmin ? [] : [actor.userId],
  );

  const activeTrip = tripsRes.rows[0] ?? null;
  let qrSvg: string | null = null;
  if (
    activeTrip &&
    activeTrip.short_ref &&
    !activeTrip.revoked_at &&
    !activeTrip.consumed_at
  ) {
    qrSvg = await QRCode.toString(activeTrip.short_ref, {
      type: 'svg',
      margin: 2,
      width: 220,
      color: { dark: '#191B2D', light: '#FFFFFF' },
    });
  }

  const casesRes = await query<{
    id: string;
    ticket_code: string;
    category: string;
    status: string;
    owner_queue: string;
    created_at: string;
  }>(
    `SELECT id, ticket_code, category, status, owner_queue, created_at
     FROM cases ${isAdmin ? '' : 'WHERE reporter_id = $1'} ORDER BY created_at DESC`,
    isAdmin ? [] : [actor.userId],
  );

  return (
    <AppShell
      actor={actor}
      title="My trip pass"
      subtitle="Show this pass at the mine gate. Report transport issues privately if needed."
    >
      <DriverClient
        activeTrip={
          activeTrip
            ? {
                id: activeTrip.id,
                plate: activeTrip.plate,
                siteName: activeTrip.site_name,
                buyerName: activeTrip.buyer_name,
                plannedKg: Number(activeTrip.planned_kg),
                serviceDay: activeTrip.service_day,
                state: activeTrip.state,
                shortRef: activeTrip.short_ref,
                expiresAt: activeTrip.expires_at,
                revokedAt: activeTrip.revoked_at,
                revokeReason: activeTrip.revoke_reason,
                consumedAt: activeTrip.consumed_at,
                qrSvg,
              }
            : null
        }
        cases={casesRes.rows.map((c) => ({
          id: c.id,
          ticketCode: c.ticket_code,
          category: c.category,
          status: c.status,
          ownerQueue: c.owner_queue,
          createdAt: c.created_at,
        }))}
      />
    </AppShell>
  );
}
