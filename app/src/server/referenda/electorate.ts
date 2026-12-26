import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { delegations, members, memberships } from '@/db/schema';
import type { Referendum } from '@/db/schema';

/**
 * The member a Referendum is about, who may not vote on it (CR-001).
 *
 * Phase 1 covers delegation targets only. For removal Issues encoded through a
 * governance-profile change, a future version will wire an explicit
 * subject_member_id.
 */
export async function subjectMemberIdFor(referendum: Referendum): Promise<string | null> {
  if (!referendum.targetDelegationId) return null;
  const del = await db
    .select({ granteeMemberId: delegations.granteeMemberId })
    .from(delegations)
    .where(eq(delegations.id, referendum.targetDelegationId))
    .limit(1);
  return del[0]?.granteeMemberId ?? null;
}

/** Active members of a Space, excluding deleted accounts. */
export async function activeMemberIds(spaceId: string): Promise<ReadonlySet<string>> {
  const rows = await db
    .select({ memberId: memberships.memberId })
    .from(memberships)
    .innerJoin(members, eq(members.id, memberships.memberId))
    .where(
      and(
        eq(memberships.spaceId, spaceId),
        eq(memberships.status, 'active'),
        isNull(members.deletedAt),
      ),
    );
  return new Set(rows.map((r) => r.memberId));
}
