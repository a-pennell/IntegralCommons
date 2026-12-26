import { notFound, redirect } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  FileText,
  History,
  Leaf,
  MessageSquare,
  Plus,
  Reply,
} from 'lucide-react';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { quorumStates } from '@/db/schema';
import { requireSession } from '@/server/auth';
import { getIssueBySlugForMember, recordIssueView } from '@/server/issues';
import { listPerspectivesForIssue, type PerspectiveWithAuthor } from '@/server/perspectives';
import { renderMarkdown } from '@/lib/markdown';
import { getSpaceBySlugForMember } from '@/server/spaces';
import { listSummariesForIssue, type SummaryWithAuthor } from '@/server/civic-memory';
import { findActiveDelegations, memberHoldsCapability } from '@/server/delegations';
import { SPACE_EXPORT_SECTIONS } from '@/server/export';
import { StatusStamp, type Status } from '@/components/ui/status-stamp';
import { transitionStatusAction, volunteerFacilitatorAction } from './action';
import { getPerspectiveLens } from './perspective-lens';
import styles from './issue-detail.module.css';
import { Posted } from './posted';

type RouteParams = { spaceSlug: string; issueSlug: string };

export default async function IssueDetailPage({
  params,
  searchParams,
}: {
  params: Promise<RouteParams>;
  searchParams: Promise<{ posted?: string }>;
}) {
  const { posted } = await searchParams;
  const session = await requireSession();
  const { spaceSlug, issueSlug } = await params;
  if (!session.ok) {
    redirect(`/login?next=${encodeURIComponent(`/spaces/${spaceSlug}/issues/${issueSlug}`)}`);
  }

  const space = await getSpaceBySlugForMember(spaceSlug, session.value.memberId);
  if (!space) notFound();

  const issue = await getIssueBySlugForMember({
    spaceId: space.space.id,
    slug: issueSlug,
    viewerMemberId: session.value.memberId,
  });
  if (!issue) notFound();

  void recordIssueView({ issueId: issue.id, memberId: session.value.memberId });

  const [perspectives, quorumRow, summaries, hasFacilitation, activeFacilitators] =
    await Promise.all([
      listPerspectivesForIssue(issue.id),
      db.select().from(quorumStates).where(eq(quorumStates.issueId, issue.id)).limit(1),
      listSummariesForIssue(issue.id),
      memberHoldsCapability({
        spaceId: space.space.id,
        issueId: issue.id,
        memberId: session.value.memberId,
        capability: 'facilitation',
      }),
      findActiveDelegations({
        spaceId: space.space.id,
        issueId: issue.id,
        capability: 'facilitation',
      }),
    ]);
  const quorum = quorumRow[0] ?? null;
  const sections = parseSections(issue.structuredSections);

  const renderedBodies = new Map<string, string>();
  await Promise.all(
    perspectives.map(async (p) => {
      renderedBodies.set(p.id, await renderMarkdown(p.bodyMarkdown));
    }),
  );

  const summaryHtml = summaries[0] ? await renderMarkdown(summaries[0].bodyMarkdown) : null;

  const canContribute = issue.status !== 'decided' && issue.status !== 'archived';

  const spacePath = `/spaces/${space.space.slug}`;
  const issuePath = `${spacePath}/issues/${issue.slug}`;
  const perspectivePath = `${issuePath}/perspectives/new`;
  const decisionPath = issue.currentDecisionRecordId ? `${issuePath}/decision` : null;
  const isFacilitationStage = issue.status === 'open' || issue.status === 'exploring';
  const canVolunteer = isFacilitationStage && !hasFacilitation && activeFacilitators.length === 0;
  const structuredSections = [
    { title: 'Problem framings', items: sections.problemFramings },
    { title: 'Constraints', items: sections.constraints },
    { title: 'Stakeholders', items: sections.stakeholders },
    { title: 'Known facts', items: sections.knownFacts },
    { title: 'Open questions', items: sections.openQuestions },
  ].filter(({ items }) => items.length > 0);
  const governanceChange = getGovernanceChange(issue.structuredSections);
  const authorizesExport =
    (issue.structuredSections as { changeType?: unknown } | null)?.changeType ===
    SPACE_EXPORT_SECTIONS.changeType;
  const hasIssueBrief = structuredSections.length > 0 || governanceChange !== null;

  return (
    <main className={styles.page}>
      <a href={`${spacePath}/issues`} className={styles.backLink}>
        <ArrowLeft aria-hidden="true" size={16} />
        All issues
      </a>
      <header>
        <div className={styles.heroMeta}>
          <StatusStamp status={issue.status as Status} />
          <span className={styles.issueId}>ISS-{shortId(issue.id)}</span>
          <span className={styles.opened}>
            Opened{' '}
            <time dateTime={issue.createdAt.toISOString()}>{formatLongDate(issue.createdAt)}</time>
          </span>
        </div>
        <div className={styles.heroContent}>
          <div>
            <h1 className={styles.title}>{issue.title}</h1>
            <p className={styles.scope}>{issue.scope}</p>
            {authorizesExport ? (
              <p className={styles.hint}>
                Deciding this issue lets any active member download all of this Space&apos;s data.
              </p>
            ) : null}
          </div>
          {canContribute ? (
            <a href={perspectivePath} className={styles.primaryButton}>
              <Plus aria-hidden="true" size={16} />
              Add a perspective
            </a>
          ) : decisionPath ? (
            <a href={decisionPath} className={styles.primaryButton}>
              <FileText aria-hidden="true" size={16} />
              View decision
            </a>
          ) : null}
        </div>
        {issue.scopeTags.length > 0 || issue.hasEcologicalScope ? (
          <ul className={styles.tags} aria-label="Issue scope tags">
            {issue.scopeTags.map((tag, index) => (
              <li className={styles.tag} key={`${tag}-${index}`}>
                {tag}
              </li>
            ))}
            {issue.hasEcologicalScope ? (
              <li className={`${styles.tag} ${styles.ecologicalTag}`}>
                <Leaf aria-hidden="true" size={13} />
                Ecological
              </li>
            ) : null}
          </ul>
        ) : null}
      </header>

      <nav className={styles.sectionNav} aria-label="Issue navigation">
        {hasIssueBrief ? <a href="#issue-brief">Issue brief</a> : null}
        <a href="#perspectives">
          Perspectives <span className={styles.count}>{perspectives.length}</span>
        </a>
        <a href={`${issuePath}/timeline`}>
          <History aria-hidden="true" size={16} />
          Civic Memory
        </a>
        {canContribute && decisionPath ? <a href={decisionPath}>Decision record</a> : null}
      </nav>

      {issue.status === 'stalled' && quorum ? (
        <aside className={styles.stalled}>
          <AlertCircle aria-hidden="true" size={19} />
          <div>
            <h2>More members need to view this issue</h2>
            <p>
              A decision is on hold until the awareness threshold is met. {quorum.awarenessCount} of{' '}
              {quorum.awarenessRequired} required members have viewed this issue (
              {Math.round((quorum.awarenessCount / Math.max(quorum.awarenessRequired, 1)) * 100)}
              %). Share this issue with other members of the Space.
            </p>
          </div>
        </aside>
      ) : null}

      <div className={styles.workspace}>
        {quorum || canVolunteer || (hasFacilitation && isFacilitationStage) ? (
          <aside className={styles.rail} aria-label="Issue progress and facilitation">
            {quorum ? (
              <section className={styles.railPanel} aria-labelledby="quorum-heading">
                <h2 className={styles.railTitle} id="quorum-heading">
                  Quorum
                </h2>
                <div className={styles.quorumMetrics}>
                  <QuorumMetric
                    label="Awareness"
                    description="Members who viewed this issue"
                    count={quorum.awarenessCount}
                    required={quorum.awarenessRequired}
                  />
                  <QuorumMetric
                    label="Participation"
                    description="Members who posted a perspective"
                    count={quorum.participationCount}
                    required={quorum.participationRequired}
                  />
                </div>
                <div className={styles.quorumFooter}>
                  <p className={styles.quorumStatus} data-met={quorum.decisionQuorumMet}>
                    {quorum.decisionQuorumMet ? <Check aria-hidden="true" size={15} /> : null}
                    {quorum.decisionQuorumMet ? 'Decision quorum met' : 'Decision quorum pending'}
                  </p>
                  {!quorum.decisionQuorumMet &&
                    quorum.awarenessCount >= quorum.awarenessRequired &&
                    quorum.participationCount >= quorum.participationRequired && (
                      <p className={styles.hint}>
                        Both participation thresholds are met. The decision method has its own
                        requirements.
                      </p>
                    )}
                  {quorum.deliberationPeriodEndsAt ? (
                    <div className={styles.period}>
                      <CalendarDays aria-hidden="true" size={16} />
                      <div>
                        <span>Deliberation deadline</span>
                        <time dateTime={quorum.deliberationPeriodEndsAt.toISOString()}>
                          {formatShortDate(quorum.deliberationPeriodEndsAt)}
                        </time>
                      </div>
                    </div>
                  ) : null}
                </div>
              </section>
            ) : null}

            {canVolunteer ? (
              <section className={styles.railPanel} aria-labelledby="facilitation-heading">
                <h2 className={styles.railTitle} id="facilitation-heading">
                  Facilitation
                </h2>
                <p className={styles.hint}>No facilitator yet.</p>
                <form action={volunteerFacilitatorAction}>
                  <IssueActionFields
                    issueId={issue.id}
                    spaceId={space.space.id}
                    spaceSlug={space.space.slug}
                    issueSlug={issue.slug}
                  />
                  <button type="submit" className={styles.secondaryButton}>
                    Volunteer to facilitate
                  </button>
                </form>
              </section>
            ) : null}

            {hasFacilitation && isFacilitationStage ? (
              <section className={styles.railPanel} aria-labelledby="facilitation-heading">
                <h2 className={styles.railTitle} id="facilitation-heading">
                  Facilitator tools
                </h2>
                <form action={transitionStatusAction}>
                  <IssueActionFields
                    issueId={issue.id}
                    spaceId={space.space.id}
                    spaceSlug={space.space.slug}
                    issueSlug={issue.slug}
                  />
                  <input
                    type="hidden"
                    name="toStatus"
                    value={issue.status === 'open' ? 'exploring' : 'open'}
                  />
                  <button type="submit" className={styles.secondaryButton}>
                    {issue.status === 'open' ? 'Begin deliberation' : 'Return to Open'}
                  </button>
                  {issue.status === 'open' ? (
                    <p className={styles.hint}>Moves the issue to Exploring.</p>
                  ) : null}
                </form>
                <div className={styles.railLinks}>
                  {issue.status === 'exploring' ? (
                    <a className={styles.textLink} href={`${issuePath}/decision/draft`}>
                      Draft Decision Record <ArrowRight aria-hidden="true" size={14} />
                    </a>
                  ) : null}
                  <a className={styles.textLink} href={`${issuePath}/edit`}>
                    Edit framing <ArrowRight aria-hidden="true" size={14} />
                  </a>
                </div>
              </section>
            ) : null}
          </aside>
        ) : null}

        <div className={styles.issueContent}>
          {hasIssueBrief ? (
            <section className={styles.brief} id="issue-brief" aria-labelledby="brief-heading">
              <h2 className={styles.sectionTitle} id="brief-heading">
                Issue brief
              </h2>
              <div className={styles.briefPanel}>
                {governanceChange ? <GovernanceChangeDiff diff={governanceChange} /> : null}
                {structuredSections.map(({ title, items }) => (
                  <section className={styles.briefSection} key={title}>
                    <h3>{title}</h3>
                    <ul>
                      {items.map((line, index) => (
                        <li key={index}>{line}</li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </section>
          ) : null}

          {summaries.length > 0 || hasFacilitation ? (
            <section className={styles.summaryPanel} aria-labelledby="summary-heading">
              <header className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle} id="summary-heading">
                    Official summary
                  </h2>
                  {summaries[0] ? (
                    <p className={styles.summaryMeta}>
                      v{summaries[0].version} · {summaries[0].authorDisplayName ?? '[removed]'} ·{' '}
                      {formatShortDate(summaries[0].publishedAt)}
                    </p>
                  ) : null}
                </div>
                {hasFacilitation ? (
                  <a href={`${issuePath}/summary/new`} className={styles.textLink}>
                    {summaries.length > 0 ? 'Publish revision' : 'Publish first summary'}
                    <ArrowRight aria-hidden="true" size={14} />
                  </a>
                ) : null}
              </header>
              {summaryHtml ? (
                <div
                  className={styles.markdown}
                  dangerouslySetInnerHTML={{ __html: summaryHtml }}
                />
              ) : (
                <p className={styles.hint}>No summary published yet.</p>
              )}
              {summaries.length > 1 ? (
                <details className={styles.summaryVersions}>
                  <summary>
                    {summaries.length - 1} prior version{summaries.length > 2 ? 's' : ''}
                  </summary>
                  <ul>
                    {summaries.slice(1).map((s: SummaryWithAuthor) => (
                      <li key={s.id}>
                        v{s.version} · {s.authorDisplayName ?? '[removed]'} ·{' '}
                        {formatShortDate(s.publishedAt)}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </section>
          ) : null}

          <section
            id="perspectives"
            className={styles.perspectives}
            aria-labelledby="perspectives-heading"
          >
            <header className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle} id="perspectives-heading">
                Perspectives
              </h2>
              {canContribute && perspectives.length > 0 && (
                <a className={styles.textLink} href={perspectivePath}>
                  <Plus size={15} aria-hidden />
                  Add a perspective
                </a>
              )}
            </header>
            {perspectives.length === 0 ? (
              <div className={styles.empty}>
                <MessageSquare aria-hidden="true" size={21} />
                <div>
                  <p>No perspectives yet.</p>
                  {canContribute ? (
                    <a href={perspectivePath} className={styles.textLink}>
                      Add the first perspective <ArrowRight aria-hidden="true" size={14} />
                    </a>
                  ) : null}
                </div>
              </div>
            ) : (
              <ol className={styles.perspectiveList} role="list">
                {perspectives.map((p) => (
                  <PerspectiveBlock
                    key={p.id}
                    perspective={p}
                    posted={posted === p.id && p.authorId === session.value.memberId}
                    bodyHtml={renderedBodies.get(p.id) ?? ''}
                    canReply={canContribute && p.parentPerspectiveId === null}
                    perspectivePath={perspectivePath}
                    parentHref={
                      p.parentPerspectiveId && renderedBodies.has(p.parentPerspectiveId)
                        ? `#perspective-${p.parentPerspectiveId}`
                        : null
                    }
                  />
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function IssueActionFields({
  issueId,
  spaceId,
  spaceSlug,
  issueSlug,
}: {
  issueId: string;
  spaceId: string;
  spaceSlug: string;
  issueSlug: string;
}) {
  return (
    <>
      <input type="hidden" name="issueId" value={issueId} />
      <input type="hidden" name="spaceId" value={spaceId} />
      <input type="hidden" name="spaceSlug" value={spaceSlug} />
      <input type="hidden" name="issueSlug" value={issueSlug} />
    </>
  );
}

function QuorumMetric({
  label,
  description,
  count,
  required,
}: {
  label: string;
  description: string;
  count: number;
  required: number;
}) {
  return (
    <div className={styles.metric}>
      <div className={styles.metricLabel}>
        <h3>{label}</h3>
        <span>
          <strong>{count}</strong> · {required} required
        </span>
      </div>
      <progress
        aria-label={`${label}: ${count} of ${required} required`}
        value={required === 0 ? 1 : Math.min(count, required)}
        max={Math.max(required, 1)}
      />
      <p>{description}</p>
    </div>
  );
}

function PerspectiveBlock({
  perspective: p,
  posted,
  bodyHtml,
  canReply,
  perspectivePath,
  parentHref,
}: {
  perspective: PerspectiveWithAuthor;
  posted: boolean;
  bodyHtml: string;
  canReply: boolean;
  perspectivePath: string;
  parentHref: string | null;
}) {
  const isReply = p.parentPerspectiveId !== null;
  const lens = getPerspectiveLens(p.taxonomyType);
  const LensIcon = lens.icon;
  const initials =
    p.authorDisplayName
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((name) => Array.from(name)[0])
      .join('')
      .toLocaleUpperCase() || '?';

  return (
    <li className={styles.perspective} id={`perspective-${p.id}`} data-reply={isReply}>
      {posted && <Posted />}
      {parentHref ? (
        <a href={parentHref} className={styles.parentLink}>
          <Reply aria-hidden="true" size={14} /> Reply to perspective
        </a>
      ) : null}
      <header className={styles.perspectiveHeader}>
        <div className={styles.author}>
          <span aria-hidden="true" className={styles.avatar}>
            {initials}
          </span>
          <div>
            <div className={styles.authorName}>{p.authorDisplayName ?? '[removed member]'}</div>
            <time dateTime={p.createdAt.toISOString()}>{formatShortDate(p.createdAt)}</time>
          </div>
        </div>
        <div className={styles.badges}>
          <span className={styles.lens} data-lens={lens.tone}>
            <LensIcon aria-hidden="true" size={14} />
            {p.taxonomyType}
          </span>
          {p.fromDirectExperience ? (
            <span className={styles.experienceBadge}>Direct experience</span>
          ) : null}
        </div>
      </header>
      <div className={styles.markdown} dangerouslySetInnerHTML={{ __html: bodyHtml }} />
      {canReply ? (
        <a href={`${perspectivePath}?replyTo=${p.id}`} className={styles.replyLink}>
          <Reply aria-hidden="true" size={15} />
          Reply
        </a>
      ) : null}
    </li>
  );
}

function parseSections(raw: unknown): {
  problemFramings: string[];
  constraints: string[];
  stakeholders: string[];
  knownFacts: string[];
  openQuestions: string[];
} {
  const safe = (key: string): string[] => {
    if (!raw || typeof raw !== 'object') return [];
    const v = (raw as Record<string, unknown>)[key];
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  };
  // Older issues store this section as 'framings'.
  const problemFramings = safe('problemFramings');
  return {
    problemFramings: problemFramings.length ? problemFramings : safe('framings'),
    constraints: safe('constraints'),
    stakeholders: safe('stakeholders'),
    knownFacts: safe('knownFacts'),
    openQuestions: safe('openQuestions'),
  };
}

// ─── Governance change diff ───────────────────────────────────────────────

const PROFILE_KEY_LABEL: Record<string, string> = {
  version: 'Version',
  decisionMethodDefault: 'Decision method',
  deliberation: 'Deliberation floors',
  quorum: 'Quorum thresholds',
  rateLimits: 'Rate limits',
  stability: 'Temporal stability',
  referendumThreshold: 'Referendum threshold',
  taxonomyVocabulary: 'Perspective taxonomy',
  scopeTagVocabulary: 'Scope tags',
};

function formatProfileValue(key: string, value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.length > 0 ? value.join(', ') : '(empty)';
  if (typeof value === 'object') {
    // Format nested objects as "key: value · key: value"
    const pct = (n: unknown) => (typeof n === 'number' ? `${Math.round(n * 100)}%` : String(n));
    if (key === 'quorum') {
      const q = value as Record<string, unknown>;
      return `awareness ${pct(q.awarenessPct)} · participation ${pct(q.participationPct)} · ${q.deliberationHours}h · ×${q.extensionMultiplier}`;
    }
    if (key === 'referendumThreshold') {
      const r = value as Record<string, unknown>;
      return `${r.minimumSupporters} supporters or ${pct(r.minimumSupportersPct)}`;
    }
    return Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => `${k}: ${v}`)
      .join(' · ');
  }
  return String(value);
}

type ProfileDiffRow = { key: string; before: unknown; after: unknown };

function getGovernanceChange(raw: unknown): ProfileDiffRow[] | null {
  if (!raw || typeof raw !== 'object') return null;
  const sections = raw as Record<string, unknown>;
  if (sections.changeType !== 'governance_profile') return null;

  return Array.isArray(sections.diff)
    ? (sections.diff as ProfileDiffRow[]).filter(
        (r) => typeof r === 'object' && r !== null && 'key' in r,
      )
    : [];
}

function GovernanceChangeDiff({ diff }: { diff: ProfileDiffRow[] }) {
  return (
    <section className={styles.briefSection}>
      <h3>Proposed changes</h3>
      {diff.length === 0 ? (
        <p className={styles.hint}>No parameters differ from the current profile.</p>
      ) : (
        <div className={styles.diffTable}>
          <table>
            <thead>
              <tr>
                <th scope="col">Parameter</th>
                <th scope="col">Current</th>
                <th scope="col">Proposed</th>
              </tr>
            </thead>
            <tbody>
              {diff.map((row) => (
                <tr key={row.key}>
                  <th scope="row">{PROFILE_KEY_LABEL[row.key] ?? row.key}</th>
                  <td>{formatProfileValue(row.key, row.before)}</td>
                  <td>{formatProfileValue(row.key, row.after)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function shortId(ulid: string): string {
  return ulid.slice(-5).toUpperCase();
}

function formatShortDate(d: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

function formatLongDate(d: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}
