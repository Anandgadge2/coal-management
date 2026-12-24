import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { SchedulesClient } from './SchedulesClient';

export default async function SupplySchedulesPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  return <SchedulesClient actor={actor} />;
}
