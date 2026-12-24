import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { QueueMonitorClient } from './QueueMonitorClient';

export default async function AssociationQueuePage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  return <QueueMonitorClient actor={actor} />;
}
