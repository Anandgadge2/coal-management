import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { AuditClient } from './AuditClient';

export default async function AuditPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  return <AuditClient actor={actor} />;
}
