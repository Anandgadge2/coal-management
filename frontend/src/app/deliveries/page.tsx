import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { DeliveriesClient } from './DeliveriesClient';

export default async function DeliveriesPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  return <DeliveriesClient actor={actor} />;
}
