import crypto from 'node:crypto';
import { hasPermission, requireAnyPermission, invalidateActorCache } from '@/server/auth';
import { invalidateCachePrefix } from '@/server/cache';
import { withTransaction } from '@/server/db';
import { jsonError, jsonOk, readJsonBody } from '@/server/http';
import { DomainError } from '@/domain/quota';

export async function POST(req: Request) {
  try {
    const actor = await requireAnyPermission(['settings.manage', 'roles.manage']);
    const body = await readJsonBody<{
      displayName?: string;
      email?: string;
      orgId?: string;
      role?: string;
      siteId?: string | null;
      driverCode?: string;
      contactRef?: string;
    }>(req);

    const displayName = body.displayName?.trim() || '';
    const email = body.email?.trim().toLowerCase() || '';
    const orgId = body.orgId?.trim() || '';
    const role = body.role?.trim() || '';
    const siteId = body.siteId?.trim() || null;

    if (displayName.length < 2 || displayName.length > 100) {
      throw new DomainError('INVALID_NAME', 'Display name must be 2–100 characters.', 422);
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new DomainError('INVALID_EMAIL', 'Enter a valid email address.', 422);
    }
    if (!orgId || !role) {
      throw new DomainError('MISSING_FIELDS', 'Organisation and role are required.', 422);
    }
    // Prevent privilege escalation: only roles.manage can grant administrator role
    if (role === 'administrator' && !hasPermission(actor, 'roles.manage')) {
      throw new DomainError(
        'FORBIDDEN_ROLE_ESCALATION',
        'Only an administrator with roles.manage permission can assign the administrator role.',
        403,
      );
    }

    const result = await withTransaction(async (tx) => {
      const roleCheck = await tx.query<{ key: string }>(
        `SELECT key FROM roles WHERE key = $1 LIMIT 1`,
        [role],
      );
      if (!roleCheck.rows[0]) {
        throw new DomainError('INVALID_ROLE', `Role "${role}" does not exist.`, 422);
      }

      const orgCheck = await tx.query<{ id: string }>(
        `SELECT id FROM organisations WHERE id = $1 LIMIT 1`,
        [orgId],
      );
      if (!orgCheck.rows[0]) {
        throw new DomainError('NOT_FOUND', 'Organisation not found.', 404);
      }

      const dupUser = await tx.query<{ id: string }>(
        `SELECT id FROM users WHERE lower(email) = $1 LIMIT 1`,
        [email],
      );
      if (dupUser.rows[0]) {
        throw new DomainError('DUPLICATE_EMAIL', `User "${email}" already exists.`, 409);
      }

      const userIns = await tx.query<{ id: string }>(
        `INSERT INTO users (subject, display_name, email, status)
         VALUES ($1, $2, $3, 'active')
         RETURNING id`,
        [`portal:${email}`, displayName, email],
      );
      const userId = userIns.rows[0]!.id;

      const memIns = await tx.query<{ id: string }>(
        `INSERT INTO memberships (user_id, org_id, role, site_id, active)
         VALUES ($1, $2, $3, $4, true)
         RETURNING id`,
        [userId, orgId, role, siteId],
      );
      const membershipId = memIns.rows[0]!.id;

      // Auto-create linked driver profile when onboarding a Driver user
      let driverId: string | null = null;
      if (role === 'driver') {
        const code =
          body.driverCode?.trim().toUpperCase() ||
          `DRV-${crypto.randomInt(1000, 9999)}`;
        const contact = body.contactRef?.trim() || 'Not provided';
        const dIns = await tx.query<{ id: string }>(
          `INSERT INTO drivers (carrier_id, user_id, driver_code, full_name, contact_ref, active)
           VALUES ($1, $2, $3, $4, $5, true)
           RETURNING id`,
          [orgId, userId, code, displayName, contact],
        );
        driverId = dIns.rows[0]?.id ?? null;
      }

      await tx.query(
        `INSERT INTO audit (actor_id, org_id, action, record_type, record_id, details)
         VALUES ($1, $2, 'user.create', 'user', $3, $4::jsonb)`,
        [actor.userId, actor.membership.orgId, userId, JSON.stringify({ email, role, orgId })],
      );

      return { userId, membershipId, driverId, email, displayName, role };
    });

    invalidateActorCache();
    invalidateCachePrefix('master-options:');
    return jsonOk(result, 201);
  } catch (err) {
    return jsonError(err);
  }
}
