import { getSessionActor } from '@/server/auth';
import { jsonError, jsonOk } from '@/server/http';

export async function GET() {
  try {
    const actor = await getSessionActor();
    if (!actor) {
      return jsonOk({ actor: null }, 401);
    }
    return jsonOk({ actor }, 200);
  } catch (err) {
    return jsonError(err);
  }
}
