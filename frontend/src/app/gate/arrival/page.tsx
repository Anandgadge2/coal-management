import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { GateArrivalClient } from './GateArrivalClient';

export default async function GateArrivalPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  return <GateArrivalClient actor={actor} />;
}
