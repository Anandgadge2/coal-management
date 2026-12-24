import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { CheckInClient } from './CheckInClient';

export default async function CheckInPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  return <CheckInClient actor={actor} />;
}
