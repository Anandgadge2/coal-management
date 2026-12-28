import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Users } from 'lucide-react';
import { getSessionActor } from '@/server/auth';
import { AppShell } from '@/components/AppShell';
import { query } from '@/server/db';
import { AssociationsClient } from './AssociationsClient';

export const dynamic = 'force-dynamic';

export default async function AssociationsPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');

  const [res, orgsRes] = await Promise.all([
    query<{
      id: string;
      code: string;
      name: string;
      association_org_id: string;
      association_name: string;
      reporting_point_count: number;
      member_count: number;
      active: boolean;
    }>(
      `SELECT qp.id, qp.code, qp.name, o.id AS association_org_id, o.name AS association_name, qp.active,
              COUNT(DISTINCT rp.id)::int AS reporting_point_count,
              COUNT(DISTINCT am.id)::int AS member_count
       FROM queue_pools qp
       JOIN organisations o ON o.id = qp.association_org_id
       LEFT JOIN reporting_points rp ON rp.pool_id = qp.id AND rp.active = true
       LEFT JOIN association_members am ON am.association_org_id = qp.association_org_id AND am.state = 'active'
       GROUP BY qp.id, o.id
       ORDER BY qp.name ASC`,
    ),
    query<{ id: string; name: string }>(
      `SELECT id, name FROM organisations ORDER BY (kind = 'association') DESC, name ASC`,
    ),
  ]);

  const canManage = ['administrator', 'supervisor'].includes(actor.membership.role);

  return (
    <AppShell
      actor={actor}
      title="Association Directory"
      subtitle="Verified transport Associations, queue pools, and reporting coverage."
      action={
        <Link
          href="/association/members"
          className="inline-flex h-10 items-center gap-2 border border-white/15 bg-[#121212] px-4 text-xs font-bold uppercase tracking-wider text-neutral-200 transition hover:border-[#f59723] hover:text-[#f59723]"
        >
          <Users size={14} />
          Carrier Memberships
        </Link>
      }
    >
      <AssociationsClient
        initialRows={res.rows.map((r) => ({
          id: r.id,
          code: r.code,
          name: r.name,
          associationOrgId: r.association_org_id,
          associationName: r.association_name,
          reportingPointCount: r.reporting_point_count,
          memberCount: r.member_count,
          active: r.active,
        }))}
        orgs={orgsRes.rows}
        canManage={canManage}
      />
    </AppShell>
  );
}
