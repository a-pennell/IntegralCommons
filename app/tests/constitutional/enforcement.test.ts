import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import {
  commonsCharterSections,
  delegations,
  issues,
  members,
  memberships,
  neighborhoodMemberships,
  neighborhoods,
  quorumStates,
  referenda,
  sessions,
  spaces,
} from '@/db/schema';
import { ulid } from '@/lib/ulid';
import { startTestDb, stopTestDb, type TestDatabase } from '../helpers/test-db';

/**
 * Can one person, or an outsider, get around the constitution?
 *
 * The CR-0xx files test each rule in isolation. This file plays the bad actor:
 * a lone member, a non-member, someone who has left. Where a form supplies the
 * ids, it goes through the real server action.
 */

let sessionId = '';
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => ({ value: sessionId }), set() {}, delete() {} }),
}));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

let testDb: TestDatabase;

beforeAll(async () => {
  testDb = await startTestDb();
  process.env.DATABASE_URL = testDb.container.getConnectionUri();
}, 120_000);

afterAll(async () => {
  await stopTestDb(testDb);
});

const HOUR = 60 * 60 * 1000;
const ago = (ms: number) => new Date(Date.now() - ms);

async function member(): Promise<string> {
  const id = ulid();
  await testDb.db.insert(members).values({ id, email: `${id}@test.test`, displayName: id });
  return id;
}

async function space(memberIds: string[]): Promise<string> {
  const id = ulid();
  await testDb.db
    .insert(spaces)
    .values({ id, name: id, slug: id.toLowerCase(), bootstrapCompletedAt: new Date() });
  await testDb.db.insert(memberships).values(
    memberIds.map((memberId) => ({
      id: ulid(),
      spaceId: id,
      memberId,
      status: 'active' as const,
    })),
  );
  return id;
}

async function openIssue(spaceId: string, creatorMemberId: string): Promise<string> {
  const { createIssue } = await import('@/server/issues');
  const r = await createIssue({ spaceId, creatorMemberId, title: 'Shared tools', scope: 'Shed' });
  if (!r.ok) throw new Error(r.error.kind);
  return r.value.issueId;
}

async function facilitator(spaceId: string, issueId: string | null, memberId: string) {
  const { grantDelegation } = await import('@/server/delegations');
  const r = await grantDelegation({
    spaceId,
    issueId,
    granteeMemberId: memberId,
    granterMemberId: memberId,
    capability: 'facilitation',
    grantedByType: 'bootstrap',
  });
  if (!r.ok) throw new Error(r.error.kind);
  return r.value.delegationId;
}

/** Run a server action as `memberId`; returns the URL it redirects to. */
async function act(
  memberId: string,
  action: (form: FormData) => Promise<void>,
  fields: Record<string, string>,
): Promise<string> {
  sessionId = ulid();
  await testDb.db
    .insert(sessions)
    .values({ id: sessionId, memberId, expiresAt: new Date(Date.now() + HOUR) });
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  try {
    await action(form);
  } catch (e) {
    return (e as Error).message.replace('REDIRECT ', '');
  }
  return '';
}

const issueRow = async (id: string) =>
  (await testDb.db.select().from(issues).where(eq(issues.id, id)))[0]!;

describe('one member cannot decide alone', () => {
  async function draftBy(memberId: string, issueId: string) {
    const { draftDecisionRecord } = await import('@/server/decisions');
    const r = await draftDecisionRecord({
      issueId,
      drafterMemberId: memberId,
      whatText: 'The shed is now mine alone.',
      howMethod: 'consent',
      rationaleText: 'Because I would like that.',
      unresolvedObjectionsText: 'none',
      reviewDate: new Date(Date.now() + 1000 * HOUR),
    });
    if (!r.ok) throw new Error(r.error.kind);
    return r.value.decisionRecordId;
  }
  async function finalize(memberId: string, decisionRecordId: string) {
    const { finalizeDecisionRecord } = await import('@/server/decisions');
    const r = await finalizeDecisionRecord({ decisionRecordId, finalizerMemberId: memberId });
    if (r.ok) return 'decided';
    return r.error.kind === 'ConstitutionalViolation' ? r.error.cr : r.error.kind;
  }

  it('cannot remove the facilitator and take their place', async () => {
    const [a, b] = [await member(), await member()];
    const spaceId = await space([a, b]);
    const issueId = await openIssue(spaceId, a);
    const delegationId = await facilitator(spaceId, issueId, a);

    const { revokeDelegationAction } =
      await import('@/app/(governance)/spaces/[spaceSlug]/delegations/action');
    const to = await act(b, revokeDelegationAction, { delegationId, spaceSlug: 's' });
    expect(to).toContain('error=not_holder');

    const { volunteerFacilitatorAction } =
      await import('@/app/(governance)/spaces/[spaceSlug]/issues/[issueSlug]/action');
    await act(b, volunteerFacilitatorAction, { issueId, spaceId, spaceSlug: 's', issueSlug: 'i' });
    const rows = await testDb.db.select().from(delegations).where(eq(delegations.issueId, issueId));
    expect(rows.map((r) => [r.granteeMemberId, r.revokedAt])).toEqual([[a, null]]);
  });

  it('needs elapsed deliberation and a perspective from someone else', async () => {
    const [a, b] = [await member(), await member()];
    const spaceId = await space([a, b]);
    const issueId = await openIssue(spaceId, a);
    await facilitator(spaceId, issueId, a);
    await testDb.db
      .update(quorumStates)
      .set({ awarenessCount: 2 })
      .where(eq(quorumStates.issueId, issueId));
    const drId = await draftBy(a, issueId);

    expect(await finalize(a, drId)).toBe('CR-010');

    await testDb.db
      .update(quorumStates)
      .set({ deliberationPeriodEndsAt: ago(1000) })
      .where(eq(quorumStates.issueId, issueId));
    expect(await finalize(a, drId)).toBe('CR-011');

    const { submitPerspective } = await import('@/server/perspectives');
    const say = (authorMemberId: string) =>
      submitPerspective({ issueId, authorMemberId, bodyMarkdown: 'A view.', taxonomyType: 'risk' });
    await say(a);
    expect(await finalize(a, drId)).toBe('CR-011'); // own perspective is not enough

    await say(b);
    expect(await finalize(a, drId)).toBe('decided');
  });

  it('cannot reopen a decision and immediately decide it differently', async () => {
    const [a, b, outsider] = [await member(), await member(), await member()];
    const spaceId = await space([a, b]);
    const issueId = await openIssue(spaceId, a);
    await facilitator(spaceId, issueId, a);
    const { submitPerspective } = await import('@/server/perspectives');
    await submitPerspective({
      issueId,
      authorMemberId: b,
      bodyMarkdown: 'A view.',
      taxonomyType: 'risk',
    });
    await testDb.db
      .update(quorumStates)
      .set({ awarenessCount: 2, deliberationPeriodEndsAt: ago(1000) })
      .where(eq(quorumStates.issueId, issueId));
    expect(await finalize(a, await draftBy(a, issueId))).toBe('decided');

    const { reopenIssue } = await import('@/server/issues');
    const byOutsider = await reopenIssue({ issueId, actorMemberId: outsider, reason: 'No' });
    expect(!byOutsider.ok && byOutsider.error.kind).toBe('NotAuthorized');

    expect((await reopenIssue({ issueId, actorMemberId: a, reason: 'New facts' })).ok).toBe(true);
    expect(await finalize(a, await draftBy(a, issueId))).toBe('CR-010');
  });

  it('only the founder can decide Bootstrap', async () => {
    const [founder, outsider] = [await member(), await member()];
    const spaceId = await space([founder]);
    await testDb.db
      .update(spaces)
      .set({ bootstrapCompletedAt: null })
      .where(eq(spaces.id, spaceId));
    const { ensureBootstrapIssue } = await import('@/server/spaces');
    const boot = await ensureBootstrapIssue({ spaceId, founderMemberId: founder });
    if (!boot.ok) throw new Error('bootstrap failed');

    await expect(draftBy(outsider, boot.value.issueId)).rejects.toThrow('NotAuthorized');
    const drId = await draftBy(founder, boot.value.issueId);
    expect(await finalize(outsider, drId)).toBe('NotAuthorized');
  });
});

describe('authority stays within one community', () => {
  it('a non-member cannot revoke a delegation', async () => {
    const [a, outsider] = [await member(), await member()];
    const spaceId = await space([a]);
    const delegationId = await facilitator(spaceId, null, a);
    const { revokeDelegation } = await import('@/server/delegations');
    const r = await revokeDelegation({ delegationId, actorMemberId: outsider });
    expect(!r.ok && r.error.kind).toBe('NotAuthorized');
  });

  it('a facilitator cannot act on another Space’s Issue by pairing it with their own Space', async () => {
    const [victim, intruder] = [await member(), await member()];
    const theirs = await space([victim]);
    const own = await space([intruder]);
    const issueId = await openIssue(theirs, victim);
    await facilitator(own, null, intruder);

    const { transitionStatusAction, volunteerFacilitatorAction } =
      await import('@/app/(governance)/spaces/[spaceSlug]/issues/[issueSlug]/action');
    const form = { issueId, spaceId: own, spaceSlug: 's', issueSlug: 'i' };
    const to = await act(intruder, transitionStatusAction, { ...form, toStatus: 'exploring' });
    expect(to).toContain('error=not_facilitator');
    expect((await issueRow(issueId)).status).toBe('open');

    const other = await member();
    const third = await space([other]);
    await act(other, volunteerFacilitatorAction, { ...form, spaceId: third });
    const rows = await testDb.db.select().from(delegations).where(eq(delegations.issueId, issueId));
    expect(rows).toHaveLength(0);

    const { archiveIssue } = await import('@/server/issues');
    const archived = await archiveIssue({ issueId, actorMemberId: intruder });
    expect(!archived.ok && archived.error.kind).toBe('NotAuthorized');
  });

  it('a facilitator who leaves the Space loses the capability', async () => {
    const [a, b] = [await member(), await member()];
    const spaceId = await space([a, b]);
    const issueId = await openIssue(spaceId, a);
    await facilitator(spaceId, issueId, b);
    const { memberHoldsCapability } = await import('@/server/delegations');
    const holds = () =>
      memberHoldsCapability({ spaceId, issueId, memberId: b, capability: 'facilitation' });
    expect(await holds()).toBe(true);
    await testDb.db
      .update(memberships)
      .set({ status: 'departed', departedAt: new Date() })
      .where(eq(memberships.memberId, b));
    expect(await holds()).toBe(false);
  });

  describe('neighborhoods', () => {
    async function neighborhood(steward: string, others: string[] = []) {
      const id = ulid();
      const slug = id.toLowerCase();
      await testDb.db
        .insert(neighborhoods)
        .values({ id, name: id, slug, createdByMemberId: steward });
      await testDb.db.insert(neighborhoodMemberships).values([
        { id: ulid(), neighborhoodId: id, memberId: steward, role: 'steward' as const },
        ...others.map((memberId) => ({
          id: ulid(),
          neighborhoodId: id,
          memberId,
          role: 'member' as const,
        })),
      ]);
      return { id, slug };
    }
    const membershipOf = async (memberId: string) =>
      (
        await testDb.db
          .select()
          .from(neighborhoodMemberships)
          .where(eq(neighborhoodMemberships.memberId, memberId))
      )[0]!;

    it('a steward cannot change roles or ratify a charter next door', async () => {
      const [a, b, neighbor] = [await member(), await member(), await member()];
      const own = await neighborhood(a);
      const other = await neighborhood(b, [neighbor]);

      const { updateRoleAction } =
        await import('@/app/(commons)/neighborhoods/[neighborhoodSlug]/stewardship/members/action');
      const { id: membershipId } = await membershipOf(neighbor);
      const role = 'steward';
      await act(a, updateRoleAction, { neighborhoodSlug: own.slug, membershipId, role });
      expect((await membershipOf(neighbor)).role).toBe('member');
      await act(b, updateRoleAction, { neighborhoodSlug: other.slug, membershipId, role });
      expect((await membershipOf(neighbor)).role).toBe('steward');

      const { draftCharterSection } = await import('@/server/commons-charter');
      const drafted = await draftCharterSection({
        neighborhoodId: other.id,
        sectionKey: 'k',
        title: 'T',
        body: 'B',
        draftedByMemberId: b,
      });
      if (!drafted.ok) throw new Error('draft failed');
      const { ratifySectionAction } =
        await import('@/app/(commons)/neighborhoods/[neighborhoodSlug]/charter/[sectionId]/ratify/action');
      const { sectionId } = drafted.value;
      await act(a, ratifySectionAction, { neighborhoodSlug: own.slug, sectionId });
      const [section] = await testDb.db
        .select()
        .from(commonsCharterSections)
        .where(eq(commonsCharterSections.id, sectionId));
      expect(section?.status).toBe('draft');
    });

    it('a steward who leaves loses access, and rejoins as an ordinary member', async () => {
      const a = await member();
      const { id, slug } = await neighborhood(a);
      const { getNeighborhoodBySlugForMember, joinNeighborhood, leaveNeighborhood } =
        await import('@/server/neighborhoods');
      const { writeStdEntry } = await import('@/server/stewardship');

      await leaveNeighborhood({ neighborhoodId: id, memberId: a });
      expect(await getNeighborhoodBySlugForMember(slug, a)).toBeNull();
      const entry = await writeStdEntry({
        neighborhoodId: id,
        actorMemberId: a,
        entryType: 'action_taken',
      });
      expect(entry.ok).toBe(false);

      await joinNeighborhood({ neighborhoodId: id, memberId: a });
      expect((await getNeighborhoodBySlugForMember(slug, a))?.membership.role).toBe('member');
    });
  });
});

describe('one vote cannot carry a referendum', () => {
  /** A 10-member Space with a vote open on one member's delegation. */
  async function openVote() {
    const ids = await Promise.all(Array.from({ length: 10 }, member));
    const spaceId = await space(ids);
    const delegationId = await facilitator(spaceId, null, ids[9]!);
    const id = ulid();
    await testDb.db.insert(referenda).values({
      id,
      spaceId,
      initiatedByMemberId: ids[0]!,
      targetType: 'delegation',
      targetDelegationId: delegationId,
      status: 'voting',
      minimumThresholdRequired: 2,
      deliberationStartedAt: ago(100 * HOUR),
      votingStartedAt: new Date(),
    });
    const { castVote, closeReferendum } = await import('@/server/referenda');
    return {
      ids,
      delegationId,
      vote: async (memberIds: string[], choice: 'support' | 'oppose' = 'support') => {
        for (const voterMemberId of memberIds) {
          const r = await castVote({ referendumId: id, voterMemberId, choice });
          if (!r.ok) throw new Error(r.error.kind);
        }
      },
      close: async (actorMemberId: string) => {
        const r = await closeReferendum({ referendumId: id, actorMemberId });
        return r.ok ? r.value.outcome : r.error.kind;
      },
      endWindow: () =>
        testDb.db
          .update(referenda)
          .set({ votingStartedAt: ago(73 * HOUR) })
          .where(eq(referenda.id, id)),
    };
  }

  it('cannot be closed by an outsider, or early by the first voter', async () => {
    const r = await openVote();
    await r.vote([r.ids[0]!]);
    expect(await r.close(await member())).toBe('NotAuthorized');
    expect(await r.close(r.ids[0]!)).toBe('Conflict');
  });

  it('fails below half of active members, even unopposed', async () => {
    const r = await openVote();
    await r.vote(r.ids.slice(0, 4));
    await r.endWindow();
    expect(await r.close(r.ids[0]!)).toBe('insufficient_quorum');
    const [d] = await testDb.db
      .select()
      .from(delegations)
      .where(eq(delegations.id, r.delegationId));
    expect(d?.revokedAt).toBeNull();
  });

  it('passes at half, once the window has elapsed', async () => {
    const r = await openVote();
    await r.vote(r.ids.slice(0, 5));
    await r.vote(r.ids.slice(5, 7), 'oppose');
    await r.endWindow();
    expect(await r.close(r.ids[0]!)).toBe('revoked');
  });

  it('can close early once every eligible member has voted', async () => {
    const r = await openVote();
    await r.vote(r.ids.slice(0, 9)); // ids[9] is the subject and may not vote
    expect(await r.close(r.ids[0]!)).toBe('revoked');
  });
});
