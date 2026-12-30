import { redirect } from 'next/navigation';
import { getSessionActor, hasAnyPermission } from '@/server/auth';
import { query } from '@/server/db';
import { AppShell } from '@/components/AppShell';
import { SitesClient, type SiteRow } from './SitesClient';

export const dynamic = 'force-dynamic';

export default async function SitesPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');

  const res = await query<SiteRow>(
    `SELECT s.id,
            o.name AS supplier_name,
            s.name,
            s.code,
            s.timezone,
            COALESCE((SELECT COUNT(*) FROM listings l WHERE l.site_id = s.id), 0)::int AS listing_count,
            COALESCE((SELECT COUNT(*) FROM monthly_schedules ms WHERE ms.site_id = s.id), 0)::int AS schedule_count
     FROM sites s
     JOIN organisations o ON o.id = s.supplier_id
     ORDER BY s.name ASC`,
  );

  const canCreate = hasAnyPermission(actor, [
    'supply.manage',
    'settings.view',
    'roles.manage',
  ]);

  return (
    <AppShell
      actor={actor}
      title="Sites & Sidings"
      subtitle="Manage mine gates, coal sidings, and weighbridge sites used in monthly schedules and supply listings."
    >
      <SitesClient initialSites={res.rows} canCreate={canCreate} />
    </AppShell>
  );
}
