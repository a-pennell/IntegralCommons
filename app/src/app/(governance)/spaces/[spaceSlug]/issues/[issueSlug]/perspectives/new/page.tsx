import { notFound, redirect } from 'next/navigation';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { requireSession } from '@/server/auth';
import { resolveGovernanceProfile } from '@/server/governance-config';
import { getIssueBySlugForMember } from '@/server/issues';
import { getSpaceBySlugForMember } from '@/server/spaces';
import styles from '../../issue-detail.module.css';
import { getPerspectiveLens } from '../../perspective-lens';
import { submitPerspectiveAction } from './action';

type RouteParams = { spaceSlug: string; issueSlug: string };
type SearchParams = { replyTo?: string; error?: string };

export default async function NewPerspectivePage({
  params,
  searchParams,
}: {
  params: Promise<RouteParams>;
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireSession();
  const { spaceSlug, issueSlug } = await params;
  if (!session.ok) {
    redirect(
      `/login?next=${encodeURIComponent(
        `/spaces/${spaceSlug}/issues/${issueSlug}/perspectives/new`,
      )}`,
    );
  }

  const space = await getSpaceBySlugForMember(spaceSlug, session.value.memberId);
  if (!space) notFound();

  const issue = await getIssueBySlugForMember({
    spaceId: space.space.id,
    slug: issueSlug,
    viewerMemberId: session.value.memberId,
  });
  if (!issue) notFound();

  const profile = resolveGovernanceProfile(space.space.governanceProfile);
  const { replyTo, error } = await searchParams;
  const isReply = Boolean(replyTo);

  const issuePath = `/spaces/${space.space.slug}/issues/${issue.slug}`;

  return (
    <main className={styles.page}>
      <div className={styles.compose}>
        <a href={issuePath} className={styles.backLink}>
          <ArrowLeft aria-hidden="true" size={16} />
          Back to issue
        </a>
        <header>
          <h1 className={styles.title}>
            {isReply ? 'Respond to a perspective' : 'Add a perspective'}
          </h1>
          <p className={styles.composeIssue}>{issue.title}</p>
        </header>

        {error ? (
          <p className={styles.composeError} role="alert">
            <AlertCircle aria-hidden="true" size={16} />
            {describeError(error)}
          </p>
        ) : null}

        <form action={submitPerspectiveAction} className={styles.composeForm}>
          <input type="hidden" name="issueId" value={issue.id} />
          {replyTo ? <input type="hidden" name="parentPerspectiveId" value={replyTo} /> : null}

          <fieldset aria-describedby="lens-hint">
            <legend className={styles.fieldTitle}>Perspective lens</legend>
            <p className={styles.hint} id="lens-hint">
              Choose the lens that best fits what you’re bringing to the discussion.
            </p>
            <div className={styles.lensChoices}>
              {profile.taxonomyVocabulary.map((taxonomy, index) => {
                const { icon: LensIcon, tone, prompt } = getPerspectiveLens(taxonomy);
                const id = `lens-${index}`;
                return (
                  <label key={id} className={styles.lensChoice}>
                    <span className={styles.lensIcon} data-lens={tone}>
                      <LensIcon aria-hidden="true" size={15} />
                    </span>
                    <span>
                      <span className={styles.lensName} id={`${id}-name`}>
                        {taxonomy}
                      </span>
                      {prompt ? (
                        <span className={styles.hint} id={`${id}-prompt`}>
                          {prompt}
                        </span>
                      ) : null}
                    </span>
                    <input
                      type="radio"
                      name="taxonomyType"
                      value={taxonomy}
                      required
                      defaultChecked={index === 0}
                      aria-labelledby={`${id}-name`}
                      aria-describedby={prompt ? `${id}-prompt` : undefined}
                    />
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className={styles.bodyField}>
            <label className={styles.fieldTitle} htmlFor="bodyMarkdown">
              Your perspective
            </label>
            <textarea
              id="bodyMarkdown"
              name="bodyMarkdown"
              aria-describedby="perspective-hint"
              required
              minLength={1}
              maxLength={10_000}
              rows={7}
            />
            <p className={styles.hint} id="perspective-hint">
              Markdown formatting is supported.
            </p>
          </div>

          <label className={styles.experienceChoice}>
            <input
              type="checkbox"
              name="fromDirectExperience"
              value="on"
              aria-labelledby="experience-label"
              aria-describedby="experience-hint"
            />
            <span>
              <strong id="experience-label">I’m speaking from direct experience</strong>
              <span className={styles.hint} id="experience-hint">
                This helps the group recognize firsthand knowledge.
              </span>
            </span>
          </label>

          <div className={styles.formActions}>
            <button type="submit" className={styles.primaryButton}>
              Post perspective
            </button>
            <a href={`${issuePath}#perspectives`} className={styles.secondaryButton}>
              Cancel
            </a>
          </div>
        </form>
      </div>
    </main>
  );
}

function describeError(kind: string): string {
  switch (kind) {
    case 'validation':
      return 'Check the perspective text and the lens you selected.';
    case 'nesting':
      return 'Replies are one level deep. Respond to the original perspective.';
    case 'archived':
      return 'This issue must be reopened before you can add a perspective.';
    default:
      return 'Something went wrong. Please try again.';
  }
}
