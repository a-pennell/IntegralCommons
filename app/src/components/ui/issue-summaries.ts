import { count, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { perspectives, type Issue } from '@/db/schema';
import type { IssueSummary } from './issue-list';

const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// Called after listIssuesForSpace has scoped the rows to the current member.
// Count contributions in a single read without fetching authors or comment text.
export async function summarizeIssues(visible: readonly Issue[]): Promise<IssueSummary[]> {
  if (!visible.length) return [];
  const totals = await db
    .select({ id: perspectives.issueId, n: count() })
    .from(perspectives)
    .where(
      inArray(
        perspectives.issueId,
        visible.map((i) => i.id),
      ),
    )
    .groupBy(perspectives.issueId);
  const contributions = new Map(totals.map((t) => [t.id, t.n]));
  return visible.map(({ title, slug, scopeTags, status, id, hasEcologicalScope, createdAt }) => ({
    title,
    slug,
    scopeTags,
    status,
    id,
    hasEcologicalScope,
    date: date.format(createdAt),
    contributions: contributions.get(id) ?? 0,
  }));
}
