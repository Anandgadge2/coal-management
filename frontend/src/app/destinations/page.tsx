import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { DestinationsClient } from './DestinationsClient';

export default async function DestinationsPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  return <DestinationsClient actor={actor} />;
}
