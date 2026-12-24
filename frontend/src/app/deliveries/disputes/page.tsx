import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { DeliveriesClient } from '@/app/deliveries/DeliveriesClient';

export default async function DeliveryDisputesPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  return <DeliveriesClient actor={actor} />;
}
