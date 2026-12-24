export const THEME = {
  // CoalFlow Executive Color System (matches frontend/src/app/tokens.css)
  canvas: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceSubtle: '#F1F5F9',
  border: '#E2E8F0',
  borderSoft: '#F1F5F9',
  ink: '#0F172A',
  inkSoft: '#1E293B',
  muted: '#475569',
  mutedLight: '#64748B',
  primary: '#047857',
  primaryHover: '#065F46',
  primarySoft: '#ECFDF5',
  primaryBorder: '#A7F3D0',
  primaryDark: '#064E3B',
  nav: '#0F172A',

  // Semantic tints (matching web portal KPI & badge system)
  successBg: '#ECFDF5',
  successBorder: '#A7F3D0',
  successText: '#047857',

  infoBg: '#EFF6FF',
  infoBorder: '#BFDBFE',
  infoText: '#1D4ED8',

  warnBg: '#FFFBEB',
  warnBorder: '#FDE68A',
  warnText: '#92400E',

  dangerBg: '#FFF1F2',
  dangerBorder: '#FECDD3',
  dangerText: '#B91C1C',

  slateBg: '#F1F5F9',
  slateBorder: '#CBD5E1',
  slateText: '#334155',

  radiusCard: 16,
  radiusControl: 12,
  radiusPill: 999,
} as const;

export interface StatusTone {
  bg: string;
  text: string;
  border: string;
}

export function getStatusTone(status?: string | null): StatusTone {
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
      bg: THEME.successBg,
      text: THEME.successText,
      border: THEME.successBorder,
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
      bg: THEME.warnBg,
      text: THEME.warnText,
      border: THEME.warnBorder,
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
      bg: THEME.dangerBg,
      text: THEME.dangerText,
      border: THEME.dangerBorder,
    };
  }
  if (s.includes('transit') || s.includes('route') || s.includes('open') || s.includes('gate')) {
    return {
      bg: THEME.infoBg,
      text: THEME.infoText,
      border: THEME.infoBorder,
    };
  }
  return {
    bg: THEME.slateBg,
    text: THEME.slateText,
    border: THEME.slateBorder,
  };
}

export const SHADOW = {
  card: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  elevated: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 5,
  },
  tabBar: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 6,
  },
} as const;
