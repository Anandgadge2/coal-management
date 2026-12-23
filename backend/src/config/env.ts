function normalizeDatabaseUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const sslMode = parsed.searchParams.get('sslmode');
    if (
      (sslMode === 'require' || sslMode === 'prefer' || sslMode === 'verify-ca') &&
      !parsed.searchParams.has('uselibpqcompat')
    ) {
      parsed.searchParams.set('sslmode', 'verify-full');
      return parsed.toString();
    }
  } catch {
    // Non-standard connection string; pass through unchanged
  }
  return url;
}

const rawDbUrl = process.env.DATABASE_URL?.trim();
if (!rawDbUrl) {
  throw new Error('DATABASE_URL is required. CoalFlow backend strictly uses PostgreSQL.');
}

export const env = {
  port: Number(process.env.PORT ?? 5000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  databaseUrl: normalizeDatabaseUrl(rawDbUrl),
  frontendOrigin: (
    process.env.FRONTEND_ORIGIN ??
    'http://localhost:3000,https://coal-frontend-pugarch.vercel.app'
  )
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  demoPassword: process.env.DEMO_PASSWORD ?? 'CoalFlow@2026',
};
