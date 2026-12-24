import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { TransportNewClient } from './TransportNewClient';

export default async function TransportNewPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  return <TransportNewClient actor={actor} />;
}
