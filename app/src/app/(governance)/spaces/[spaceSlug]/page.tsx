import { notFound, redirect } from 'next/navigation';
import type { Route } from 'next';
import { requireSession } from '@/server/auth';
import { ensureBootstrapIssue, getSpaceBySlugForMember } from '@/server/spaces';
import { listIssuesForSpace } from '@/server/issues';
import { listReferendaForSpace } from '@/server/referenda';
import { ArrowRight, Plus, UserPlus, Vote, PauseCircle } from 'lucide-react';
import { IssueList } from '@/components/ui/issue-list';
import { summarizeIssues } from '@/components/ui/issue-summaries';
import { CommonsScene } from '@/components/ui/commons-scene';
import { StatusStamp } from '@/components/ui/status-stamp';

type RouteParams = { spaceSlug: string };

export default async function SpaceDashboardPage({ params }: { params: Promise<RouteParams> }) {
  const session = await requireSession();
  if (!session.ok) {
    const { spaceSlug } = await params;
    redirect(`/login?next=${encodeURIComponent(`/spaces/${spaceSlug}`)}`);
  }

  const { spaceSlug } = await params;
  const result = await getSpaceBySlugForMember(spaceSlug, session.value.memberId);
  if (!result) notFound();
  const { space } = result;

  const isPreBootstrap = space.bootstrapCompletedAt === null;
  let bootstrapIssueSlug: string | null = null;
  if (isPreBootstrap) {
    const res = await ensureBootstrapIssue({
      spaceId: space.id,
      founderMemberId: session.value.memberId,
    });
    if (res.ok) bootstrapIssueSlug = res.value.slug;
  }

  const [activeIssues, allReferenda] = await Promise.all([
    listIssuesForSpace({
      spaceId: space.id,
      viewerMemberId: session.value.memberId,
      statuses: ['open', 'exploring', 'reopened'],
      limit: 11,
    }),
    listReferendaForSpace(space.id),
  ]);

  const openReferenda = allReferenda.filter((r) => r.status !== 'closed');
  const stalledCount = await listIssuesForSpace({
    spaceId: space.id,
    viewerMemberId: session.value.memberId,
    statuses: ['stalled'],
    limit: 100,
  }).then((rows) => rows.length);

  const rows = await summarizeIssues(activeIssues.slice(0, 10));
  const base = '/spaces/' + space.slug;
  const targets = {
    governance_profile_change: 'Governance change',
    decision_record: 'Decision review',
    delegation: 'Delegation review',
  };
  return (
    <main className="ic-content">
      <header className="ic-hero">
        <div className="ic-welcome">
          <div className="ic-dateline">
            {new Intl.DateTimeFormat('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            }).format(new Date())}
          </div>
          <h1>{space.name}</h1>
          <div className="ic-actions">
            {isPreBootstrap ? null : (
              <a className="ic-btn ic-primary" href={(base + '/issues/new') as Route}>
                <Plus size={17} aria-hidden />
                Open an issue
              </a>
            )}
            <a className="ic-btn ic-secondary" href={(base + '/invite') as Route}>
              <UserPlus size={16} aria-hidden />
              Invite a member
            </a>
          </div>
        </div>
        <CommonsScene className="ic-view" />
      </header>
      {isPreBootstrap && bootstrapIssueSlug ? (
        <section className="ic-first">
          <h2>Decide how your group will make decisions</h2>
          <p>
            Your group needs to agree on its rules by consent before it can take up other issues.
          </p>
          <a className="ic-anchor" href={(base + '/issues/' + bootstrapIssueSlug) as Route}>
            Review the first issue <ArrowRight size={16} />
          </a>
        </section>
      ) : null}
      <div className="ic-columns">
        <section>
          <div className="ic-blockhead">
            <h2>
              Active issues <span>{activeIssues.length > 10 ? '10+' : activeIssues.length}</span>
            </h2>
            <a className="ic-anchor" href={(base + '/issues') as Route}>
              All issues <ArrowRight size={15} aria-hidden />
            </a>
          </div>
          {rows.length ? (
            <IssueList rows={rows} spaceSlug={space.slug} />
          ) : (
            <div className="ic-empty">
              <strong>No active issues</strong>
              <p>
                {isPreBootstrap
                  ? 'Agree on your group’s rules to get started.'
                  : 'Bring a question to the group by opening an issue.'}
              </p>
            </div>
          )}
        </section>
        <aside className="ic-agenda" aria-label="Other business">
          <section>
            <div className="ic-blockhead">
              <h2>
                Open referenda <span>{openReferenda.length}</span>
              </h2>
            </div>
            {openReferenda.length ? (
              openReferenda.map((r) => (
                <a className="ic-ballot" key={r.id} href={(base + '/referenda/' + r.id) as Route}>
                  <StatusStamp status={r.status} />
                  <strong>{targets[r.targetType]}</strong>
                  <span className="metadata">REF-{r.id.slice(-5)}</span>
                </a>
              ))
            ) : (
              <div className="ic-novotes">
                <Vote size={23} strokeWidth={1.6} aria-hidden />
                <p>No referenda are open right now.</p>
              </div>
            )}
            <a href={(base + '/referenda') as Route} className="ic-anchor">
              All referenda <ArrowRight size={15} aria-hidden />
            </a>
          </section>
          {stalledCount > 0 && (
            <a className="ic-stalled" href={(base + '/issues?status=stalled') as Route}>
              <PauseCircle size={19} aria-hidden />
              <span>
                {stalledCount === 100 ? '100+' : stalledCount} stalled{' '}
                {stalledCount === 1 ? 'issue' : 'issues'}
              </span>
              <ArrowRight size={16} aria-hidden />
            </a>
          )}
        </aside>
      </div>
    </main>
  );
}
