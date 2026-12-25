export interface PermissionDef {
  key: string;
  module: string;
  label: string;
  description: string;
}

export interface RoleDef {
  key: string;
  name: string;
  description: string;
  homePath: string;
  isSystem: boolean;
  permissions: string[];
}

export const PERMISSION_CATALOG: PermissionDef[] = [
  // Supply & Listings
  {
    key: 'supply.view',
    module: 'Supply & Allocation',
    label: 'View supply listings',
    description: 'Browse site supply drafts, published listings and lifting windows.',
  },
  {
    key: 'supply.manage',
    module: 'Supply & Allocation',
    label: 'Create & publish supply',
    description: 'Create monthly coal supply drafts and publish lifting windows.',
  },
  {
    key: 'queue.view',
    module: 'Supply & Allocation',
    label: 'View request queue',
    description: 'Inspect buyer requests in strict FIFO receipt sequence.',
  },
  {
    key: 'queue.decide',
    module: 'Supply & Allocation',
    label: 'Approve or reject requests',
    description: 'Decide the head pending request and generate daily quota buckets.',
  },

  // Offers & Buyers
  {
    key: 'offers.view',
    module: 'Offers & Buyers',
    label: 'Browse & submit offers',
    description: 'View published coal offers and submit lifting requests.',
  },
  {
    key: 'allocations.nominate',
    module: 'Offers & Buyers',
    label: 'Nominate transporters',
    description: 'Nominate fleet carriers against approved allocations.',
  },

  // Fleet & Dispatch
  {
    key: 'fleet.manage',
    module: 'Fleet & Dispatch',
    label: 'Manage fleet & trip passes',
    description: 'Assign vehicles/drivers to nominations, issue and revoke trip passes.',
  },

  // Driver & Field
  {
    key: 'driver.pass',
    module: 'Field & Gate',
    label: 'View own trip pass',
    description: 'Access assigned trip QR pass and lifting instructions.',
  },
  {
    key: 'incidents.report',
    module: 'Field & Gate',
    label: 'Report transport incidents',
    description: 'File private incident reports tied to assigned trips.',
  },
  {
    key: 'gate.admit',
    module: 'Field & Gate',
    label: 'Verify & admit at gate',
    description: 'Verify trip passes online and record vehicle gate admission.',
  },

  // Weighbridge
  {
    key: 'weights.settle',
    module: 'Weighbridge',
    label: 'Record & settle weights',
    description: 'Enter weighbridge slips, settle net weights and flag excess exceptions.',
  },

  // Cases
  {
    key: 'cases.view',
    module: 'Cases & Incidents',
    label: 'View scoped cases',
    description: 'View incident tickets assigned to user scope or reporter.',
  },
  {
    key: 'cases.manage',
    module: 'Cases & Incidents',
    label: 'Triage & update cases',
    description: 'Assign, post updates, add private notes and resolve incident cases.',
  },

  // Schedule & Reports
  {
    key: 'schedule.view',
    module: 'Planning & Reports',
    label: 'View lifting calendar',
    description: 'View monthly lifting windows and day-by-day supply coverage.',
  },
  {
    key: 'reports.view',
    module: 'Planning & Reports',
    label: 'View & export reports',
    description: 'Access lifting balance ledger, reconciliation status and CSV export.',
  },

  // Administration
  {
    key: 'settings.view',
    module: 'Administration',
    label: 'View settings & memberships',
    description: 'Inspect active policy decisions and organisation membership grants.',
  },
  {
    key: 'settings.manage',
    module: 'Administration',
    label: 'Manage memberships',
    description: 'Grant, revoke or reassign user organisation memberships.',
  },
  {
    key: 'roles.manage',
    module: 'Administration',
    label: 'Manage dynamic roles & RBAC',
    description: 'Create custom roles and toggle permissions dynamically across the portal.',
  },
];

export const DEFAULT_ROLES: RoleDef[] = [
  {
    key: 'supplier_officer',
    name: 'Supplier Officer',
    description: 'Manages monthly coal supply listings and approves buyer requests in FIFO order.',
    homePath: '/supply',
    isSystem: true,
    permissions: [
      'supply.view',
      'supply.manage',
      'queue.view',
      'queue.decide',
      'schedule.view',
      'reports.view',
      'settings.view',
    ],
  },
  {
    key: 'buyer',
    name: 'Buyer',
    description: 'Submits coal lifting requests, monitors allocations and nominates transporters.',
    homePath: '/offers',
    isSystem: true,
    permissions: [
      'offers.view',
      'allocations.nominate',
      'schedule.view',
      'reports.view',
    ],
  },
  {
    key: 'dispatcher',
    name: 'Dispatcher',
    description: 'Assigns vehicles and drivers to nominated allocations and issues trip passes.',
    homePath: '/fleet',
    isSystem: true,
    permissions: ['fleet.manage', 'schedule.view'],
  },
  {
    key: 'driver',
    name: 'Driver',
    description: 'Views assigned trip pass QR and submits private transport incident reports.',
    homePath: '/driver',
    isSystem: true,
    permissions: ['driver.pass', 'incidents.report', 'cases.view'],
  },
  {
    key: 'gate_officer',
    name: 'Gate Officer',
    description: 'Verifies trip passes online and admits trucks into the mine siding.',
    homePath: '/gate',
    isSystem: true,
    permissions: ['gate.admit'],
  },
  {
    key: 'weigh_operator',
    name: 'Weigh Operator',
    description: 'Records weighbridge slips and settles net coal weights against holds.',
    homePath: '/weights',
    isSystem: true,
    permissions: ['weights.settle'],
  },
  {
    key: 'supervisor',
    name: 'Site Supervisor',
    description: 'Oversees queue fairness, gate operations, weighbridge exceptions and reports.',
    homePath: '/queue',
    isSystem: true,
    permissions: [
      'queue.view',
      'queue.decide',
      'gate.admit',
      'weights.settle',
      'schedule.view',
      'reports.view',
      'settings.view',
    ],
  },
  {
    key: 'case_worker',
    name: 'Case Worker',
    description: 'Triages and resolves driver incident tickets inside scoped queues.',
    homePath: '/cases',
    isSystem: true,
    permissions: ['cases.view', 'cases.manage'],
  },
  {
    key: 'administrator',
    name: 'Administrator',
    description: 'Full platform administration including dynamic roles, permissions and memberships.',
    homePath: '/settings',
    isSystem: true,
    permissions: PERMISSION_CATALOG.map((p) => p.key),
  },
];

export const ROLE_HOME_OPTIONS = [
  { path: '/supply', label: 'Supply listings (/supply)' },
  { path: '/queue', label: 'Request queue (/queue)' },
  { path: '/offers', label: 'Coal offers (/offers)' },
  { path: '/fleet', label: 'Fleet dispatch (/fleet)' },
  { path: '/driver', label: 'Driver trip pass (/driver)' },
  { path: '/gate', label: 'Gate check (/gate)' },
  { path: '/weights', label: 'Weighbridge (/weights)' },
  { path: '/cases', label: 'Incident cases (/cases)' },
  { path: '/schedule', label: 'Lifting calendar (/schedule)' },
  { path: '/reports', label: 'Reports (/reports)' },
  { path: '/settings', label: 'Settings (/settings)' },
  { path: '/roles', label: 'Roles & Permissions (/roles)' },
  { path: '/profile', label: 'My profile (/profile)' },
];

export const DEMO_PASSWORD = 'CoalFlow@2026';

export type MainRoleCategory =
  | 'supplier'
  | 'buyer'
  | 'transporter'
  | 'authority'
  | 'platform'
  | 'custom';

export interface RoleGroupDef {
  id: MainRoleCategory;
  label: string;
  description: string;
  roleKeys: string[];
}

/**
 * Organizes CoalFlow sub-roles under the 5 primary tenant/organisation boundaries
 * (+ Custom dynamic roles created via /roles).
 */
export const ROLE_GROUPS: RoleGroupDef[] = [
  {
    id: 'supplier',
    label: 'Supplier (Mine / Siding)',
    description: 'Supply planning, FCFS queue control, gate admission & weighbridge.',
    roleKeys: ['supplier_officer', 'supervisor', 'gate_officer', 'weigh_operator'],
  },
  {
    id: 'buyer',
    label: 'Buyer (Plant / Utility)',
    description: 'Request submission, allocations & carrier nominations.',
    roleKeys: ['buyer'],
  },
  {
    id: 'transporter',
    label: 'Transporter (Fleet)',
    description: 'Vehicle scheduling, QR pass issuance & driver trip execution.',
    roleKeys: ['dispatcher', 'driver'],
  },
  {
    id: 'authority',
    label: 'Authority (Oversight)',
    description: 'DPDP-isolated grievance routing and incident case resolution.',
    roleKeys: ['case_worker'],
  },
  {
    id: 'platform',
    label: 'Platform Administration',
    description: 'System governance, dynamic RBAC, sites & memberships.',
    roleKeys: ['administrator'],
  },
];

export function getMainRoleCategory(roleKey: string): MainRoleCategory {
  for (const group of ROLE_GROUPS) {
    if (group.roleKeys.includes(roleKey)) return group.id;
  }
  return 'custom';
}

export function slugifyRoleKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}
