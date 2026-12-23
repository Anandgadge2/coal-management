import { NextRequest } from 'next/server';
import { requireSessionActor } from '@/server/auth';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { previewPolicySchedule } from '@/domain/v3';
import { DomainError } from '@/domain/quota';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireSessionActor();
    const { id: siteId } = await context.params;
    const body = await readJsonBody<{
      approvedKg?: number;
      startDay?: string;
      endDay?: string;
      previewDays?: number;
      windowDays?: number;
    }>(req);

    if (!body.approvedKg || !body.startDay || !body.endDay) {
      throw new DomainError(
        'INVALID_INPUT',
        'approvedKg, startDay, and endDay are required.',
        422,
      );
    }

    const preview = previewPolicySchedule({
      approvedKg: Number(body.approvedKg),
      startDay: body.startDay,
      endDay: body.endDay,
      previewDays: body.previewDays ?? 6,
      windowDays: body.windowDays ?? 3,
    });

    return jsonOk({ siteId, ...preview });
  } catch (err) {
    return jsonError(err);
  }
}
