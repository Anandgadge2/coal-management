export type ThemeMode = 'dark' | 'light';

export interface CoalFlowPalette {
  mode: ThemeMode;
  canvas: string;
  surface: string;
  surfaceSubtle: string;
  border: string;
  borderSoft: string;

  // Header & Hero surfaces
  nav: string;
  navSurface: string;
  navBorder: string;
  navInk: string;
  navMuted: string;

  // Hero card (always authoritative industrial contrast)
  heroBg: string;
  heroSurface: string;
  heroBorder: string;
  heroInk: string;
  heroMuted: string;

  // Typography
  ink: string;
  inkSoft: string;
  muted: string;
  mutedLight: string;

  // Brand Industrial Amber (exact match to frontend/src/app/tokens.css)
  primary: string;
  primaryHover: string;
  primaryOn: string;
  primarySoft: string;
  primaryBorder: string;
  primaryText: string;

  // Semantic KPI & Badge Tints
  successBg: string;
  successBorder: string;
  successText: string;

  infoBg: string;
  infoBorder: string;
  infoText: string;

  warnBg: string;
  warnBorder: string;
  warnText: string;

  dangerBg: string;
  dangerBorder: string;
  dangerText: string;

  slateBg: string;
  slateBorder: string;
  slateText: string;

  radiusCard: number;
  radiusControl: number;
  radiusPill: number;
}

/**
 * Default Dark Theme — Obsidian & Industrial Amber
 * Matches frontend/src/app/tokens.css (:root / html[data-theme='dark'])
 */
export const DARK_THEME: CoalFlowPalette = {
  mode: 'dark',
  canvas: '#070707',
  surface: '#111111',
  surfaceSubtle: '#171717',
  border: 'rgba(255, 255, 255, 0.14)',
  borderSoft: 'rgba(255, 255, 255, 0.08)',

  nav: '#050505',
  navSurface: '#141414',
  navBorder: 'rgba(255, 255, 255, 0.11)',
  navInk: '#F5F5F5',
  navMuted: '#A3A3A3',

  heroBg: '#111111',
  heroSurface: '#1A1A1A',
  heroBorder: 'rgba(245, 151, 35, 0.35)',
  heroInk: '#F5F5F5',
  heroMuted: '#A3A3A3',

  ink: '#F5F5F5',
  inkSoft: '#E5E5E5',
  muted: '#A3A3A3',
  mutedLight: '#737373',

  primary: '#F59723',
  primaryHover: '#E0820F',
  primaryOn: '#0A0A0A',
  primarySoft: 'rgba(245, 151, 35, 0.14)',
  primaryBorder: 'rgba(245, 151, 35, 0.40)',
  primaryText: '#F59723',

  successBg: 'rgba(16, 185, 129, 0.14)',
  successBorder: 'rgba(52, 211, 153, 0.35)',
  successText: '#34D399',

  infoBg: 'rgba(56, 189, 248, 0.14)',
  infoBorder: 'rgba(56, 189, 248, 0.35)',
  infoText: '#38BDF8',

  warnBg: 'rgba(245, 151, 35, 0.15)',
  warnBorder: 'rgba(245, 151, 35, 0.40)',
  warnText: '#FBBF24',

  dangerBg: 'rgba(244, 63, 94, 0.15)',
  dangerBorder: 'rgba(251, 113, 133, 0.40)',
  dangerText: '#FB7185',

  slateBg: '#1A1A1A',
  slateBorder: 'rgba(255, 255, 255, 0.12)',
  slateText: '#D4D4D4',

  radiusCard: 12,
  radiusControl: 8,
  radiusPill: 999,
};

/**
 * Light Theme — Crisp Industrial Light + Amber
 * Matches frontend/src/app/tokens.css (html[data-theme='light'])
 */
export const LIGHT_THEME: CoalFlowPalette = {
  mode: 'light',
  canvas: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceSubtle: '#F1F5F9',
  border: '#E2E8F0',
  borderSoft: '#F1F5F9',

  nav: '#FFFFFF',
  navSurface: '#F1F5F9',
  navBorder: '#E2E8F0',
  navInk: '#0F172A',
  navMuted: '#475569',

  heroBg: '#0F172A',
  heroSurface: '#1E293B',
  heroBorder: '#334155',
  heroInk: '#F8FAFC',
  heroMuted: '#CBD5E1',

  ink: '#0F172A',
  inkSoft: '#1E293B',
  muted: '#475569',
  mutedLight: '#64748B',

  primary: '#D97706',
  primaryHover: '#B45309',
  primaryOn: '#FFFFFF',
  primarySoft: 'rgba(245, 151, 35, 0.14)',
  primaryBorder: 'rgba(217, 119, 6, 0.35)',
  primaryText: '#B45309',

  successBg: '#ECFDF5',
  successBorder: '#6EE7B7',
  successText: '#047857',

  infoBg: '#EFF6FF',
  infoBorder: '#93C5FD',
  infoText: '#1D4ED8',

  warnBg: '#FFFBEB',
  warnBorder: '#FCD34D',
  warnText: '#92400E',

  dangerBg: '#FFF1F2',
  dangerBorder: '#FDA4AF',
  dangerText: '#B91C1C',

  slateBg: '#F1F5F9',
  slateBorder: '#CBD5E1',
  slateText: '#334155',

  radiusCard: 12,
  radiusControl: 8,
  radiusPill: 999,
};

export function getTheme(mode: ThemeMode): CoalFlowPalette {
  return mode === 'light' ? LIGHT_THEME : DARK_THEME;
}

export interface StatusTone {
  bg: string;
  text: string;
  border: string;
}

export function getStatusTone(
  status: string | null | undefined,
  theme: CoalFlowPalette,
): StatusTone {
  const s = (status || '').toLowerCase();
  if (
    s.includes('complete') ||
    s.includes('deliver') ||
    s.includes('assign') ||
    s.includes('active') ||
    s.includes('resolved') ||
    s.includes('verified') ||
    s.includes('approved')
  ) {
    return {
      bg: theme.successBg,
      text: theme.successText,
      border: theme.successBorder,
    };
  }
  if (
    s.includes('wait') ||
    s.includes('pend') ||
    s.includes('queue') ||
    s.includes('delay') ||
    s.includes('review') ||
    s.includes('received')
  ) {
    return {
      bg: theme.warnBg,
      text: theme.warnText,
      border: theme.warnBorder,
    };
  }
  if (
    s.includes('cancel') ||
    s.includes('reject') ||
    s.includes('expire') ||
    s.includes('fail') ||
    s.includes('block') ||
    s.includes('revoke')
  ) {
    return {
      bg: theme.dangerBg,
      text: theme.dangerText,
      border: theme.dangerBorder,
    };
  }
  if (s.includes('transit') || s.includes('route') || s.includes('open') || s.includes('gate')) {
    return {
      bg: theme.infoBg,
      text: theme.infoText,
      border: theme.infoBorder,
    };
  }
  return {
    bg: theme.slateBg,
    text: theme.slateText,
    border: theme.slateBorder,
  };
}

export const SHADOW = {
  card: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  elevated: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 4,
  },
  tabBar: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 8,
  },
} as const;
