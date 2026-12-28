import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { DomainError } from '@/domain/quota';

export async function readJsonBody<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new DomainError('INVALID_JSON', 'Request body must be valid JSON.', 422);
  }
}

export function jsonOk<T>(
  data: T,
  status = 200,
  headers?: Record<string, string>,
): NextResponse {
  return NextResponse.json(data, { status, headers });
}

export function jsonError(err: unknown): NextResponse {
  const correlationId = crypto.randomUUID();

  if (err instanceof DomainError) {
    return NextResponse.json(
      {
        code: err.code,
        message: err.message,
        correlationId,
        ...(err.details ?? {}),
      },
      { status: err.status },
    );
  }

  const pgErr = err as { code?: string; message?: string };
  if (pgErr?.code === '23505') {
    return NextResponse.json(
      {
        code: 'DUPLICATE_CONFLICT',
        message: 'A conflicting record already exists.',
        correlationId,
      },
      { status: 409 },
    );
  }
  if (pgErr?.code === '23514') {
    return NextResponse.json(
      {
        code: 'CONSTRAINT_VIOLATION',
        message: 'Operation violates a balance or state constraint.',
        correlationId,
      },
      { status: 409 },
    );
  }

  console.error(`[CoalFlow API Error] correlationId=${correlationId}`, err);
  return NextResponse.json(
    {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred.',
      correlationId,
    },
    { status: 500 },
  );
}
