import { notFound, redirect } from 'next/navigation';
import type { Route } from 'next';
import { requireSession } from '@/server/auth';
import { listIssuesForSpace } from '@/server/issues';
import { getSpaceBySlugForMember } from '@/server/spaces';
import { Plus } from 'lucide-react';
import { summarizeIssues } from '@/components/ui/issue-summaries';
import { IssueBrowser } from '@/components/ui/issue-browser';

type RouteParams = { spaceSlug: string };
type SearchParams = { status?: string; q?: string };

export default async function IssuesIndexPage({
  params,
  searchParams,
}: {
  params: Promise<RouteParams>;
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireSession();
  const { spaceSlug } = await params;
  const { status, q } = await searchParams;
  if (!session.ok) {
    redirect(`/login?next=${encodeURIComponent(`/spaces/${spaceSlug}/issues`)}`);
  }

  const found = await getSpaceBySlugForMember(spaceSlug, session.value.memberId);
  if (!found) notFound();
  const { space } = found;

  const all = await listIssuesForSpace({
    spaceId: space.id,
    viewerMemberId: session.value.memberId,
  });

  const rows = await summarizeIssues(all);
  return (
    <main className="ic-content">
      <header className="ic-page-heading">
        <h1>Issues</h1>
        {space.bootstrapCompletedAt && (
          <a href={`/spaces/${space.slug}/issues/new` as Route} className="ic-btn ic-primary">
            <Plus size={17} aria-hidden />
            Open an issue
          </a>
        )}
      </header>
      <IssueBrowser
        initialQuery={typeof q === 'string' ? q : ''}
        rows={rows}
        status={status ?? 'all'}
        spaceSlug={space.slug}
      />
    </main>
  );
}
