import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { members, neighborhoodMemberships } from '@/db/schema';
import type { Member, NeighborhoodMembership } from '@/db/schema';

export type NeighborhoodMember = {
  member: Member;
  membership: NeighborhoodMembership;
};

export async function listMembersForNeighborhood(
  neighborhoodId: string,
): Promise<NeighborhoodMember[]> {
  const rows = await db
    .select()
    .from(neighborhoodMemberships)
    .innerJoin(members, eq(members.id, neighborhoodMemberships.memberId))
    .where(
      and(
        eq(neighborhoodMemberships.neighborhoodId, neighborhoodId),
        isNull(neighborhoodMemberships.leftAt),
      ),
    )
    .orderBy(neighborhoodMemberships.joinedAt);

  return rows.map((r) => ({
    member: r.members,
    membership: r.neighborhood_memberships,
  }));
}

/** Set a member's role. Scoped to one neighborhood; a mismatched id changes nothing. */
export async function setMembershipRole(args: {
  readonly neighborhoodId: string;
  readonly membershipId: string;
  readonly role: 'member' | 'steward';
}): Promise<void> {
  await db
    .update(neighborhoodMemberships)
    .set({ role: args.role, updatedAt: new Date() })
    .where(
      and(
        eq(neighborhoodMemberships.id, args.membershipId),
        eq(neighborhoodMemberships.neighborhoodId, args.neighborhoodId),
        isNull(neighborhoodMemberships.leftAt),
      ),
    );
}
