import { NextResponse } from 'next/server';
import { query } from '@/server/db';

export async function GET() {
  const startedAt = Date.now();
  try {
    await query('SELECT 1 AS ok');
    return NextResponse.json({
      status: 'ok',
      db: 'connected',
      latencyMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      {
        status: 'degraded',
        db: 'unreachable',
        latencyMs: Date.now() - startedAt,
        timestamp: new Date().toISOString(),
      },
      { status: 503 },
    );
  }
}
