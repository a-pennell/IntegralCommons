import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowUpRight, CircleHelp, Clock3, HandHeart, MapPin, Package, Plus } from 'lucide-react';
import type { Route } from 'next';
import type { ReactNode } from 'react';
import { requireSession } from '@/server/auth';
import { getNeighborhoodBySlugForMember } from '@/server/neighborhoods';
import { listResourcesForNeighborhood } from '@/server/resources';
import { listActiveNeedsOffers } from '@/server/needs-offers';
import { listTransactionsForMember, computeBalance } from '@/server/time-credits';
import { CommonsScene } from '@/components/ui/commons-scene';
import styles from '@/components/local-commons/neighborhood-board.module.css';

type RouteParams = { neighborhoodSlug: string };
type SearchParams = { onboarding?: string; joined?: string };

export default async function NeighborhoodPage({
  params,
  searchParams,
}: {
  params: Promise<RouteParams>;
  searchParams: Promise<SearchParams>;
}) {
  const { neighborhoodSlug } = await params;
  const { onboarding, joined } = await searchParams;
  const isOnboarding = onboarding === 'true';
  const isNewJoin = joined === 'true' || joined === 'anonymous';
  const isAnonymousJoin = joined === 'anonymous';
  const session = await requireSession();
  if (!session.ok) redirect(`/login?next=/neighborhoods/${neighborhoodSlug}`);

  const result = await getNeighborhoodBySlugForMember(neighborhoodSlug, session.value.memberId);
  if (!result) notFound();

  const [resources, needs, offers, transactions] = await Promise.all([
    listResourcesForNeighborhood(result.neighborhood.id),
    listActiveNeedsOffers(result.neighborhood.id, 'need'),
    listActiveNeedsOffers(result.neighborhood.id, 'offer'),
    listTransactionsForMember(result.neighborhood.id, session.value.memberId, 50),
  ]);

  const balance = computeBalance(transactions);
  const hasCredits = transactions.length > 0;
  const neighborhoodPath = `/neighborhoods/${neighborhoodSlug}` as const;

  return (
    <main data-density="standard" className={styles.main}>
      <header className={styles.hero}>
        <div className={styles.heroContent}>
          <h1 className={styles.heading}>{result.neighborhood.name}</h1>
          {result.neighborhood.description ? (
            <p className={styles.description}>{result.neighborhood.description}</p>
          ) : null}
          {result.neighborhood.boundaryDescription ? (
            <p className={styles.boundary}>
              <MapPin size={15} aria-hidden="true" />
              <span>
                <strong>Boundary</strong> · {result.neighborhood.boundaryDescription}
              </span>
            </p>
          ) : null}
          {hasCredits ? (
            <Link href={`${neighborhoodPath}/credits`} className={styles.credits}>
              <Clock3 size={15} aria-hidden="true" />
              <span>
                {balance.toFixed(1)} {Math.abs(balance) === 1 ? 'hr' : 'hrs'} in time credits
              </span>
            </Link>
          ) : null}
          <div className={styles.actions}>
            <Link href={`${neighborhoodPath}/resources/new`} className={styles.primary}>
              <Plus size={17} aria-hidden="true" />
              Add a resource
            </Link>
            <Link href={`${neighborhoodPath}/needs-offers/new`} className={styles.secondary}>
              <CircleHelp size={17} aria-hidden="true" />
              Ask for help
            </Link>
          </div>
        </div>
        <CommonsScene className={styles.scene ?? ''} />
      </header>

      {/* New-member welcome banner */}
      {isNewJoin ? (
        <div className={styles.notice}>
          <p>
            <strong>Welcome to {result.neighborhood.name}!</strong>{' '}
            {isAnonymousJoin
              ? 'You joined anonymously, keeping your name private from the platform. You can browse resources and post needs at any time.'
              : 'Add a resource to introduce yourself to the neighborhood, or browse what your neighbors have to share.'}
          </p>
        </div>
      ) : null}

      {/* Pre-seed onboarding checklist — shown once right after creation */}
      {isOnboarding && result.membership.role === 'steward' ? (
        <div className={styles.notice}>
          <div className="eyebrow mb-1 text-[color:var(--color-accent)]">Launch checklist</div>
          <h2 className="mb-3 text-(length:--text-body) font-[var(--font-display)] font-semibold text-[color:var(--color-ink)]">
            Seed your neighborhood before you invite anyone
          </h2>
          <p className="mb-4 text-(length:--text-small) text-[color:var(--color-ink-soft)]">
            List a few items or skills so new neighbors can see what they can borrow or offer.
          </p>
          <ol className="mb-5 space-y-3 text-(length:--text-small) text-[color:var(--color-ink)]">
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[color:var(--color-accent)] text-(length:--text-caption) font-bold text-[color:var(--color-accent)]">
                1
              </span>
              <span>
                <Link
                  href={`/neighborhoods/${neighborhoodSlug}/resources/new`}
                  className="font-medium text-[color:var(--color-accent)] hover:underline"
                >
                  Add your first resources
                </Link>{' '}
                — tools, skills, spaces, and materials you can share. Common starting points: drill,
                ladder, sewing machine, meeting space, a skill you enjoy teaching.
                {resources.length > 0 ? (
                  <span className="ml-2 text-[color:var(--color-muted)]">
                    ({resources.length} added so far)
                  </span>
                ) : null}
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[color:var(--color-accent)] text-(length:--text-caption) font-bold text-[color:var(--color-accent)]">
                2
              </span>
              <span>
                <strong>Share the join link</strong> with close neighbors first — people you&apos;ve
                already confirmed resources with.{' '}
                <span className="text-(length:--text-caption) font-[var(--font-mono)] text-[color:var(--color-muted)]">
                  /neighborhoods/{neighborhoodSlug}/join
                </span>
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[color:var(--color-accent)] text-(length:--text-caption) font-bold text-[color:var(--color-accent)]">
                3
              </span>
              <span>
                <Link
                  href={`/neighborhoods/${neighborhoodSlug}/charter`}
                  className="font-medium text-[color:var(--color-accent)] hover:underline"
                >
                  Review the template charter
                </Link>{' '}
                — it was pre-seeded for you. Edit sections to match your neighborhood&apos;s
                agreements, then ratify together at your launch event.
              </span>
            </li>
          </ol>
          <div className={styles.actions}>
            <Link href={`${neighborhoodPath}/resources/new`} className={styles.primary}>
              Add first resource
            </Link>
            <Link href={neighborhoodPath} className={styles.secondary}>
              Dismiss
            </Link>
          </div>
        </div>
      ) : null}

      <section aria-labelledby="neighborhood-board">
        <h2 id="neighborhood-board" className={styles.boardHeading}>
          Neighborhood board
        </h2>
        <ul className={styles.summary}>
          <SummaryLink
            href={`${neighborhoodPath}/resources`}
            kind="resource"
            icon={<Package size={19} aria-hidden="true" />}
            label="Resources"
            activity={`${resources.length} listed`}
            description="Tools, spaces, and skills neighbors share."
          />
          <SummaryLink
            href={`${neighborhoodPath}/needs-offers`}
            kind="need"
            icon={<CircleHelp size={19} aria-hidden="true" />}
            label="Needs"
            activity={`${needs.length} active`}
            description="See who could use a hand."
          />
          <SummaryLink
            href={`${neighborhoodPath}/needs-offers?tab=offers`}
            kind="offer"
            icon={<HandHeart size={19} aria-hidden="true" />}
            label="Offers"
            activity={`${offers.length} active`}
            description="See what neighbors are offering."
          />
        </ul>
      </section>
    </main>
  );
}

function SummaryLink<Href extends string>({
  href,
  kind,
  icon,
  label,
  activity,
  description,
}: {
  href: Route<Href>;
  kind: 'resource' | 'need' | 'offer';
  icon: ReactNode;
  label: string;
  activity: string;
  description: string;
}) {
  return (
    <li>
      <Link href={href} className={styles.summaryLink}>
        <span className={styles.summaryIcon} data-kind={kind}>
          {icon}
        </span>
        <ArrowUpRight size={17} aria-hidden="true" className={styles.summaryArrow} />
        <span className={styles.summaryTitle}>
          <span className={styles.summaryLabel}>{label}</span>
          <span className={styles.count}>{activity}</span>
        </span>
        <p className={styles.summaryDescription}>{description}</p>
      </Link>
    </li>
  );
}
