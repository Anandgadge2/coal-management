import { Landing } from './Landing';
import { getSessionActor } from '@/server/auth';
import type { Role } from '@/domain/types';

const ROLE_HOME: Record<Role, string> = {
  supplier_officer: '/supply',
  buyer: '/offers',
  dispatcher: '/fleet',
  driver: '/driver',
  gate_officer: '/gate',
  weigh_operator: '/weights',
  supervisor: '/queue',
  case_worker: '/cases',
  administrator: '/settings',
};

export default async function HomePage() {
  const actor = await getSessionActor();
  return (
    <Landing
      destination={actor ? ROLE_HOME[actor.membership.role] : '/login'}
    />
  );
}
