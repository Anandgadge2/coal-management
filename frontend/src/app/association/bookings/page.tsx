import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { BookingDeskClient } from './BookingDeskClient';

export default async function AssociationBookingsPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  return <BookingDeskClient actor={actor} />;
}
