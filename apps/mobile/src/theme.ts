export const THEME = {
  // CoalFlow Executive Solid Color System (matches frontend/src/app/globals.css & tokens.css)
  canvas: '#F1F5F9',
  surface: '#FFFFFF',
  surfaceSubtle: '#F8FAFC',
  border: '#CBD5E1',
  borderSoft: '#E2E8F0',

  // Dark Slate Surfaces (Header, Hero, Boot, Pass Header)
  nav: '#0F172A',
  navSurface: '#1E293B',
  navBorder: '#334155',
  navTextMuted: '#CBD5E1',
  navTextSubtle: '#94A3B8',

  // Text
  ink: '#0F172A',
  inkSoft: '#1E293B',
  muted: '#475569',
  mutedLight: '#64748B',

  // Brand Emerald (Solid)
  primary: '#047857',
  primaryHover: '#065F46',
  primaryBright: '#10B981',
  primaryDark: '#064E3B',
  primarySoft: '#D1FAE5',
  primaryTint: '#ECFDF5',
  primaryBorder: '#6EE7B7',

  // Solid Semantic KPI & Badge Tints (no translucency, matching web portal)
  successBg: '#D1FAE5',
  successBorder: '#6EE7B7',
  successText: '#065F46',

  infoBg: '#DBEAFE',
  infoBorder: '#93C5FD',
  infoText: '#1E40AF',

  warnBg: '#FEF3C7',
  warnBorder: '#FCD34D',
  warnText: '#92400E',

  dangerBg: '#FFE4E6',
  dangerBorder: '#FDA4AF',
  dangerText: '#9F1239',

  slateBg: '#E2E8F0',
  slateBorder: '#CBD5E1',
  slateText: '#1E293B',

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
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  elevated: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 4,
  },
  tabBar: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 8,
  },
} as const;
