import {
  Bell,
  Building2,
  CalendarDays,
  BookOpen,
  CircleUserRound,
  Clock3,
  KeyRound,
  Boxes,
  ListOrdered,
  ShoppingBag,
  Truck,
  Users,
  QrCode,
  ShieldAlert,
  Scale,
  FileBarChart2,
  BarChart3,
  Settings,
  MessageSquareWarning,
  Layers,
  MapPin,
} from 'lucide-react';
import type { Role } from '@/domain/types';
import { t, type Locale } from '@/i18n';
import type catalog from '../../packages/i18n/messages.json';

type NavigationKey = Extract<keyof typeof catalog.messages, `nav.${string}`>;

interface NavItem {
  href: string;
  group: NavigationKey;
  labelKey: NavigationKey;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
  roles?: Role[];
}

// Note: Marketing Home ('/') intentionally removed from authenticated portal navigation
const NAV_ITEMS: NavItem[] = [
  {
    href: '/supply',
    group: 'nav.planning',
    labelKey: 'nav.supply',
    icon: Boxes,
    permission: 'supply.view',
    roles: ['supplier_officer', 'administrator'],
  },
  {
    href: '/supply/schedules',
    group: 'nav.planning',
    labelKey: 'nav.schedules',
    icon: CalendarDays,
    roles: ['supplier_officer', 'supervisor', 'administrator'],
  },
  {
    href: '/queue',
    group: 'nav.planning',
    labelKey: 'nav.queue',
    icon: ListOrdered,
    permission: 'queue.view',
    roles: ['supplier_officer', 'supervisor', 'administrator'],
  },
  {
    href: '/offers',
    group: 'nav.planning',
    labelKey: 'nav.offers',
    icon: ShoppingBag,
    permission: 'offers.view',
    roles: ['buyer'],
  },
  {
    href: '/allocations',
    group: 'nav.planning',
    labelKey: 'nav.allocations',
    icon: Boxes,
    roles: ['buyer', 'supplier_officer', 'supervisor', 'administrator'],
  },
  {
    href: '/schedule',
    group: 'nav.planning',
    labelKey: 'nav.schedule',
    icon: CalendarDays,
    permission: 'schedule.view',
    roles: ['supplier_officer', 'buyer', 'administrator', 'supervisor'],
  },
  {
    href: '/destinations',
    group: 'nav.planning',
    labelKey: 'nav.destinations',
    icon: Layers,
    roles: ['buyer', 'supervisor', 'administrator'],
  },
  {
    href: '/transport/new',
    group: 'nav.transport',
    labelKey: 'nav.bookTransport',
    icon: ShoppingBag,
    roles: ['buyer', 'administrator'],
  },
  {
    href: '/transport/bookings',
    group: 'nav.transport',
    labelKey: 'nav.myBookings',
    icon: ShoppingBag,
    roles: ['buyer'],
  },
  {
    href: '/association/bookings',
    group: 'nav.transport',
    labelKey: 'nav.bookingDesk',
    icon: ListOrdered,
    roles: ['supervisor', 'administrator', 'supplier_officer'],
  },
  {
    href: '/fleet',
    group: 'nav.transport',
    labelKey: 'nav.fleet',
    icon: Truck,
    permission: 'fleet.manage',
    roles: ['dispatcher'],
  },
  {
    href: '/queue/check-in',
    group: 'nav.transport',
    labelKey: 'nav.checkIn',
    icon: Truck,
    roles: ['dispatcher', 'supervisor', 'administrator'],
  },
  {
    href: '/association/queue',
    group: 'nav.transport',
    labelKey: 'nav.fifoQueue',
    icon: Truck,
    roles: ['supervisor', 'administrator', 'dispatcher', 'supplier_officer'],
  },
  {
    href: '/association/assignments',
    group: 'nav.transport',
    labelKey: 'nav.assignments',
    icon: Clock3,
    roles: ['supervisor', 'administrator', 'dispatcher'],
  },
  {
    href: '/driver',
    group: 'nav.transport',
    labelKey: 'nav.driver',
    icon: QrCode,
    permission: 'driver.pass',
    roles: ['driver'],
  },
  {
    href: '/association/delays',
    group: 'nav.transport',
    labelKey: 'nav.delays',
    icon: Clock3,
    roles: ['supervisor', 'administrator', 'dispatcher', 'driver'],
  },
  {
    href: '/association/cancellations',
    group: 'nav.transport',
    labelKey: 'nav.cancellations',
    icon: ShieldAlert,
    roles: ['supervisor', 'administrator'],
  },
  {
    href: '/gate/arrival',
    group: 'nav.operations',
    labelKey: 'nav.gateArrival',
    icon: Layers,
    roles: ['gate_officer', 'supervisor', 'administrator'],
  },
  {
    href: '/gate',
    group: 'nav.operations',
    labelKey: 'nav.gate',
    icon: Layers,
    permission: 'gate.admit',
    roles: ['gate_officer', 'supervisor'],
  },
  {
    href: '/weights',
    group: 'nav.operations',
    labelKey: 'nav.weights',
    icon: Scale,
    permission: 'weights.settle',
    roles: ['weigh_operator', 'supervisor'],
  },
  {
    href: '/deliveries',
    group: 'nav.operations',
    labelKey: 'nav.deliveries',
    icon: Boxes,
    roles: ['buyer', 'supervisor', 'administrator'],
  },
  {
    href: '/incidents/new',
    group: 'nav.review',
    labelKey: 'nav.incidents',
    icon: ShieldAlert,
    permission: 'incidents.report',
    roles: ['driver'],
  },
  {
    href: '/cases',
    group: 'nav.review',
    labelKey: 'nav.cases',
    icon: MessageSquareWarning,
    permission: 'cases.view',
    roles: ['case_worker', 'driver'],
  },
  {
    href: '/cases/triage',
    group: 'nav.review',
    labelKey: 'nav.triage',
    icon: MessageSquareWarning,
    roles: ['case_worker', 'supervisor', 'administrator'],
  },
  {
    href: '/operations/exceptions',
    group: 'nav.review',
    labelKey: 'nav.exceptions',
    icon: ShieldAlert,
    roles: ['supervisor', 'administrator', 'supplier_officer'],
  },
  {
    href: '/district',
    group: 'nav.insights',
    labelKey: 'nav.district',
    icon: BarChart3,
    roles: ['supervisor', 'administrator', 'case_worker'],
  },
  {
    href: '/analytics',
    group: 'nav.insights',
    labelKey: 'nav.analytics',
    icon: BarChart3,
    permission: 'reports.view',
    roles: ['supplier_officer', 'buyer', 'supervisor', 'administrator'],
  },
  {
    href: '/reports',
    group: 'nav.insights',
    labelKey: 'nav.reports',
    icon: FileBarChart2,
    permission: 'reports.view',
    roles: ['supplier_officer', 'buyer', 'supervisor', 'administrator'],
  },
  {
    href: '/associations',
    group: 'nav.admin',
    labelKey: 'nav.associations',
    icon: Building2,
    roles: ['supervisor', 'administrator'],
  },
  {
    href: '/association/members',
    group: 'nav.admin',
    labelKey: 'nav.assocMembers',
    icon: Users,
    roles: ['supervisor', 'administrator'],
  },
  {
    href: '/admin/sites',
    group: 'nav.admin',
    labelKey: 'nav.sites',
    icon: MapPin,
    roles: ['administrator', 'supervisor', 'supplier_officer'],
  },
  {
    href: '/admin/reporting-points',
    group: 'nav.admin',
    labelKey: 'nav.reportingPoints',
    icon: Layers,
    roles: ['administrator', 'supervisor'],
  },
  {
    href: '/admin/audit',
    group: 'nav.admin',
    labelKey: 'nav.audit',
    icon: KeyRound,
    roles: ['administrator', 'supervisor'],
  },
  {
    href: '/roles',
    group: 'nav.admin',
    labelKey: 'nav.roles',
    icon: KeyRound,
    permission: 'roles.manage',
    roles: ['administrator'],
  },
  {
    href: '/settings',
    group: 'nav.admin',
    labelKey: 'nav.settings',
    icon: Settings,
    permission: 'settings.view',
    roles: ['administrator', 'supervisor', 'supplier_officer'],
  },
  {
    href: '/notifications',
    group: 'nav.account',
    labelKey: 'nav.notifications',
    icon: Bell,
  },
  {
    href: '/workspace',
    group: 'nav.account',
    labelKey: 'nav.workspace',
    icon: Layers,
  },
  {
    href: '/profile',
    group: 'nav.account',
    labelKey: 'nav.profile',
    icon: CircleUserRound,
  },
  {
    href: '/guide',
    group: 'nav.account',
    labelKey: 'nav.guide',
    icon: BookOpen,
  },
];

export function getNavigation(
  membership: { role: Role; permissions?: string[] },
  pathname: string,
  search: string,
  locale: Locale,
) {
  const actorPerms = membership.permissions ?? [];
  const isAdmin = membership.role === 'administrator';

  const visibleNav = NAV_ITEMS.filter((item) => {
    if (!item.permission && !item.roles?.length) return true;
    if (
      isAdmin &&
      ['/roles', '/settings', '/supply', '/queue', '/reports', '/schedule'].includes(item.href)
    ) {
      return true;
    }
    if (item.permission && actorPerms.length > 0) {
      return actorPerms.includes(item.permission);
    }
    return !item.roles?.length || item.roles.includes(membership.role);
  });

  const current = visibleNav
    .filter(({ href }) => pathname === href || pathname.startsWith(href + '/'))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const query = search.trim().toLowerCase();
  const matches = visibleNav.filter(({ labelKey, group }) =>
    [t(labelKey, locale), t(labelKey), t(group, locale), t(group)]
      .some((value) => value.toLowerCase().includes(query)),
  );

  return { visibleNav, matches, current };
}
