import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ChevronRight, CircleHelp, HandHeart, Plus } from 'lucide-react';
import { requireSession } from '@/server/auth';
import { getNeighborhoodBySlugForMember } from '@/server/neighborhoods';
import { listActiveNeedsOffers } from '@/server/needs-offers';
import styles from '@/components/local-commons/neighborhood-board.module.css';

type RouteParams = { neighborhoodSlug: string };
type SearchParams = { tab?: string };

export default async function NeedsOffersPage({
  params,
  searchParams,
}: {
  params: Promise<RouteParams>;
  searchParams: Promise<SearchParams>;
}) {
  const { neighborhoodSlug } = await params;
  const { tab } = await searchParams;
  const session = await requireSession();
  if (!session.ok) redirect(`/login?next=/neighborhoods/${neighborhoodSlug}/needs-offers`);

  const result = await getNeighborhoodBySlugForMember(neighborhoodSlug, session.value.memberId);
  if (!result) notFound();

  const activeTab = tab === 'offers' ? 'offers' : 'needs';
  const kind = activeTab === 'needs' ? 'need' : 'offer';
  const items = await listActiveNeedsOffers(result.neighborhood.id, kind);
  const KindIcon = kind === 'need' ? CircleHelp : HandHeart;
  const basePath = `/neighborhoods/${neighborhoodSlug}/needs-offers` as const;

  return (
    <main data-density="standard" className={styles.main}>
      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.heading}>Needs &amp; Offers</h1>
          <p className={styles.description}>
            Ask for a hand, see what your neighbors need, or offer what you can share.
          </p>
        </div>
        <Link href={`${basePath}/new`} className={styles.primary}>
          <Plus size={17} aria-hidden="true" />
          Post a need or offer
        </Link>
      </header>

      <div className={styles.toolbar}>
        <nav aria-label="Notice type" className={styles.segments}>
          <a
            href={basePath}
            aria-current={activeTab === 'needs' ? 'page' : undefined}
            className={styles.segment}
          >
            <CircleHelp size={16} aria-hidden="true" />
            Needs
          </a>
          <a
            href={`${basePath}?tab=offers`}
            aria-current={activeTab === 'offers' ? 'page' : undefined}
            className={styles.segment}
          >
            <HandHeart size={16} aria-hidden="true" />
            Offers
          </a>
        </nav>
        <span className={styles.count}>
          {items.length} active {items.length === 1 ? kind : activeTab}
        </span>
      </div>

      {items.length === 0 ? (
        <div className={styles.empty}>
          <span className={styles.rowIcon} data-kind={kind}>
            <KindIcon size={18} aria-hidden="true" />
          </span>
          <div>
            <h2 className={styles.emptyTitle}>No active {activeTab} right now</h2>
            <p className={styles.emptyText}>
              {kind === 'need'
                ? 'Post a need to let your neighbors know how they can help.'
                : 'Post an offer to let your neighbors know what you can share.'}
            </p>
          </div>
        </div>
      ) : (
        <ul className={styles.list}>
          {items.map((item) => (
            <li key={item.id}>
              <a href={`${basePath}/${item.id}`} className={styles.row}>
                <span className={styles.rowIcon} data-kind={kind}>
                  <KindIcon size={18} aria-hidden="true" />
                </span>
                <div>
                  <div className={styles.rowDetails}>
                    <span className={styles.rowTitle}>{item.title}</span>
                    {item.isUrgent ? <span className={styles.urgent}>Urgent</span> : null}
                  </div>
                  {item.body ? (
                    <p className={`${styles.rowDescription} line-clamp-2`}>{item.body}</p>
                  ) : null}
                </div>
                <ChevronRight size={17} aria-hidden="true" className={styles.arrow} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
