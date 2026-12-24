import { redirect } from 'next/navigation';
import { getSessionActor } from '@/server/auth';
import { BookingDeskClient } from '@/app/association/bookings/BookingDeskClient';

export default async function TransportBookingsPage() {
  const actor = await getSessionActor();
  if (!actor) redirect('/login');
  return <BookingDeskClient actor={actor} title="My Transport Bookings" />;
}
