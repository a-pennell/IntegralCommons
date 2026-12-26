import { eq } from 'drizzle-orm';
import { db, transaction } from '@/db';
import { delegations } from '@/db/schema';
import type { AppError } from '@/lib/errors';
import { errors } from '@/lib/errors';
import type { Result } from '@/lib/result';
import { err, ok } from '@/lib/result';
import { writeTimelineEvent } from '@/server/civic-memory';

/**
 * Revoke a Delegation. Idempotent — calling revoke on an already-revoked
 * delegation returns `ok` without mutating or writing a second event.
 *
 * CR-005: every delegation is revocable. There are two paths:
 *   - the holder steps down (this function);
 *   - the group revokes it by referendum (`referenda/close.ts`).
 * No one else may revoke unilaterally: that would let a single member remove
 * the facilitator and volunteer in their place.
 */

export type RevokeDelegationInput = {
  readonly delegationId: string;
  readonly actorMemberId: string;
};

export async function revokeDelegation(
  input: RevokeDelegationInput,
): Promise<Result<{ readonly alreadyRevoked: boolean }, AppError>> {
  const rows = await db
    .select()
    .from(delegations)
    .where(eq(delegations.id, input.delegationId))
    .limit(1);
  const existing = rows[0];
  if (!existing) return err(errors.notFound('delegation'));

  if (existing.granteeMemberId !== input.actorMemberId) {
    return err(
      errors.notAuthorized(
        'this delegation, or a referendum revoking it',
        'Only the holder can step down. Other members can open a referendum.',
      ),
    );
  }

  if (existing.revokedAt !== null) {
    return ok({ alreadyRevoked: true });
  }

  return transaction(async (tx) => {
    await tx.query(
      `UPDATE delegations
          SET revoked_at = now(),
              updated_at = now()
        WHERE id = $1
          AND revoked_at IS NULL`,
      [input.delegationId],
    );

    if (existing.issueId) {
      await writeTimelineEvent(tx, {
        issueId: existing.issueId,
        eventType: 'delegation_revoked',
        actorMemberId: input.actorMemberId,
        payload: {
          delegationId: input.delegationId,
          granteeMemberId: existing.granteeMemberId,
          capability: existing.capability,
        },
      });
    }

    return ok({ alreadyRevoked: false });
  });
}
