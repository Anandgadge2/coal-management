export interface PublicListingRow {
  id: string;
  siteName: string;
  siteCode: string;
  grade: string;
  policyLabel: string;
  windowLabel: string;
  totalTonnes: number;
  approvedTonnes: number;
  pendingRequests: number;
  status: 'published' | 'closed' | 'draft';
}

export const FALLBACK_STATS = {
  publishedTonnes: 165000,
  approvedTonnes: 118400,
  liftedTonnes: 84250,
  pendingRequests: 7,
  activeTrips: 24,
  activeRoles: 10,
  activeSites: 4,
  fulfillmentPct: 94.6,
  avgTurnaroundMin: 38,
};

export const FALLBACK_LISTINGS: PublicListingRow[] = [
  {
    id: 'TAL-2026-12A',
    siteName: 'MCL Talcher Coalfields',
    siteCode: 'TAL-01',
    grade: 'G11 · Non-Coking ROM',
    policyLabel: 'Rolling 3-Day',
    windowLabel: '01 Dec – 31 Dec 2026',
    totalTonnes: 65000,
    approvedTonnes: 52500,
    pendingRequests: 3,
    status: 'published',
  },
  {
    id: 'HIN-2026-12B',
    siteName: 'Hingula Open Cast Project',
    siteCode: 'HIN-02',
    grade: 'G12 · Washed Steam',
    policyLabel: 'Fixed 3-Day',
    windowLabel: '05 Dec – 31 Dec 2026',
    totalTonnes: 42000,
    approvedTonnes: 31800,
    pendingRequests: 2,
    status: 'published',
  },
  {
    id: 'IBV-2026-12C',
    siteName: 'IB Valley Siding No. 3',
    siteCode: 'IBV-03',
    grade: 'G10 · Thermal Sized',
    policyLabel: 'Rolling 3-Day',
    windowLabel: '10 Dec – 09 Jan 2027',
    totalTonnes: 38000,
    approvedTonnes: 22600,
    pendingRequests: 1,
    status: 'published',
  },
  {
    id: 'LAK-2026-12D',
    siteName: 'Lakhanpur Weighbridge Gate 2',
    siteCode: 'LAK-04',
    grade: 'G13 · Power Grade',
    policyLabel: 'Fixed 3-Day',
    windowLabel: '12 Dec – 11 Jan 2027',
    totalTonnes: 20000,
    approvedTonnes: 11500,
    pendingRequests: 1,
    status: 'published',
  },
];

export const RELEASE_NOTES = [
  {
    version: 'v3.0.0',
    date: '20 Dec 2026',
    tag: 'Major Release',
    title: 'Executive portal, public documentation suite & live KPI ledger',
    items: [
      'Launched public Workflow, Capabilities, Security & DPDP, System Status, Terms, Support, and Release Notes pages with unified navigation.',
      'Upgraded the home page with live PostgreSQL operational snapshot, active supply windows table, and recent dispatch ledger feed.',
      'Expanded dual-mode QR gate pass verification with instant revocation and physical plate mismatch alerts.',
      'Completed DPDP Act 2023 data access export endpoint (GET /api/v1/me/privacy) and VAPT header hardening.',
    ],
  },
  {
    version: 'v2.8.0',
    date: '28 Nov 2026',
    tag: 'Feature',
    title: 'Rolling vs. Fixed 3-day quota preview & integer-kg engine',
    items: [
      'Added side-by-side policy simulator allowing suppliers to compare rolling and fixed 3-day bucket releases before publishing.',
      'Enforced strict integer-kilogram arithmetic across PostgreSQL bucket allocations to eliminate rounding drift.',
      'Improved FCFS queue lock diagnostics showing exact earliest eligible receipt timestamps in IST.',
    ],
  },
  {
    version: 'v2.5.2',
    date: '04 Nov 2026',
    tag: 'Security',
    title: 'Private incident routing & auth rate-limiting hardening',
    items: [
      'Isolated driver grievance narratives from employer and transporter role queries at the SQL boundary.',
      'Enabled constant-time credential verification, HttpOnly SameSite=Lax cookies, and per-IP login rate limiting.',
      'Added formula-injection protection to all exported reconciliation CSV statements.',
    ],
  },
  {
    version: 'v2.2.0',
    date: '11 Oct 2026',
    tag: 'Operations',
    title: 'Multi-carrier nominations & automated excess-load flags',
    items: [
      'Enabled buyers to nominate multiple transporters under one parent allocation balance with optional tonnage caps.',
      'Automatically releases unused reserved gate holds back to the free quota bucket after weighbridge net posting.',
      'Flagged gross/tare slips exceeding tolerance for immediate Site Supervisor exception review.',
    ],
  },
];
