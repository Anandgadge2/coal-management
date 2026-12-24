import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { ExceptionsClient } from './ExceptionsClient';

export default async function ExceptionsPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  return <ExceptionsClient actor={actor} />;
}
