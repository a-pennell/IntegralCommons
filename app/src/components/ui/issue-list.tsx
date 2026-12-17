import { MessageCircle, ChevronRight, Leaf } from 'lucide-react';
import { StatusStamp } from './status-stamp';
import type { Issue } from '@/db/schema';

export type IssueSummary = Pick<
  Issue,
  'title' | 'slug' | 'id' | 'status' | 'scopeTags' | 'hasEcologicalScope'
> & { date: string; contributions: number };

export function IssueList({
  rows,
  spaceSlug,
  showIds = false,
}: {
  rows: readonly IssueSummary[];
  spaceSlug: string;
  showIds?: boolean;
}) {
  return (
    <ul className="ic-issues">
      {rows.map((i) => (
        <li key={i.id}>
          {/* Opening an issue records a view for quorum. Never prefetch these URLs. */}
          <a href={`/spaces/${spaceSlug}/issues/${i.slug}`}>
            <div className="ic-rowcopy">
              <strong>{i.title}</strong>
              <div className="ic-rowmeta">
                {showIds && <span className="metadata">ISS-{i.id.slice(-5).toUpperCase()}</span>}
                <span>{i.date}</span>
                <span>
                  <MessageCircle size={14} aria-hidden />
                  {i.contributions} {i.contributions === 1 ? 'contribution' : 'contributions'}
                </span>
                {i.hasEcologicalScope && (
                  <span className="ic-eco">
                    <Leaf size={14} aria-hidden />
                    Ecological
                  </span>
                )}
                {i.scopeTags.length > 0 && <span>{i.scopeTags.join(' · ')}</span>}
              </div>
            </div>
            <StatusStamp status={i.status} />
            <ChevronRight className="ic-chevron" size={17} aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  );
}
