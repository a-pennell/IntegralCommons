import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { requireSession } from '@/server/auth';
import { getNeighborhoodBySlugForMember } from '@/server/neighborhoods';
import { listResourcesForNeighborhood } from '@/server/resources';
import { ResourcesView } from '@/components/local-commons/resources-view';
import styles from '@/components/local-commons/neighborhood-board.module.css';

type RouteParams = { neighborhoodSlug: string };

export default async function ResourcesPage({ params }: { params: Promise<RouteParams> }) {
  const { neighborhoodSlug } = await params;
  const session = await requireSession();
  if (!session.ok) redirect(`/login?next=/neighborhoods/${neighborhoodSlug}/resources`);

  const result = await getNeighborhoodBySlugForMember(neighborhoodSlug, session.value.memberId);
  if (!result) notFound();

  const resources = await listResourcesForNeighborhood(result.neighborhood.id);

  return (
    <main data-density="standard" className={styles.main}>
      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.heading}>Resources</h1>
          <p className={styles.description}>
            Find tools to borrow, spaces to use, and skills your neighbors can share.
          </p>
        </div>
        <Link href={`/neighborhoods/${neighborhoodSlug}/resources/new`} className={styles.primary}>
          <Plus size={17} aria-hidden="true" />
          Add a resource
        </Link>
      </header>

      <ResourcesView resources={resources} neighborhoodSlug={neighborhoodSlug} />
    </main>
  );
}
