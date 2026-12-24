import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { DelaysClient } from './DelaysClient';

export default async function DelaysPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  return <DelaysClient actor={actor} />;
}
