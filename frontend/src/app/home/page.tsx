import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';

export default async function HomeRedirectPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  redirect(actor.membership.homePath || '/supply');
}
