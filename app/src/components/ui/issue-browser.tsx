'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import { IssueList, type IssueSummary } from './issue-list';

const statuses = [
  'all',
  'open',
  'exploring',
  'reopened',
  'decided',
  'stalled',
  'archived',
] as const;

export function IssueBrowser({
  spaceSlug,
  rows,
  status,
  initialQuery,
}: {
  initialQuery: string;
  spaceSlug: string;
  rows: IssueSummary[];
  status: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const current = statuses.find((s) => s === status) ?? 'all';
  const needle = query.trim().toLowerCase();
  const matches = needle
    ? rows.filter((i) =>
        [i.title, 'ISS-' + i.id.slice(-5), ...i.scopeTags].join(' ').toLowerCase().includes(needle),
      )
    : rows;
  const selected = current === 'all' ? matches : matches.filter((i) => i.status === current);
  const path = '/spaces/' + spaceSlug + '/issues';
  function url(s: string) {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (s !== 'all') params.set('status', s);
    return path + (params.size ? '?' + params.toString() : '');
  }
  return (
    <>
      {rows.length === 200 && (
        <p className="mb-3 text-sm text-[color:var(--color-muted)]">
          Search and filters cover the 200 most recent issues.
        </p>
      )}
      <label className="ic-search">
        <Search size={18} aria-hidden />
        <input
          type="search"
          value={query}
          aria-label="Search issues"
          placeholder="Search by title, topic or issue ID"
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <nav aria-label="Filter by status" className="ic-filters">
        {statuses.map((s) => (
          <a href={url(s)} key={s} aria-current={s === current ? 'page' : undefined}>
            {s[0]!.toUpperCase() + s.slice(1)}
            <span>
              {s === 'all' ? matches.length : matches.filter((i) => i.status === s).length}
            </span>
          </a>
        ))}
      </nav>
      <div className="sr-only" role="status">
        {selected.length} {selected.length === 1 ? 'issue' : 'issues'}
      </div>
      {selected.length ? (
        <IssueList rows={selected} spaceSlug={spaceSlug} showIds />
      ) : (
        <div className="ic-empty">
          <strong>
            {!rows.length
              ? 'No issues yet'
              : needle
                ? 'No matching issues'
                : 'No ' + current + ' issues'}
          </strong>
          {!rows.length ? (
            <p>Open an issue to give your group a question to discuss.</p>
          ) : needle ? (
            <button type="button" onClick={() => setQuery('')}>
              Clear search
            </button>
          ) : (
            <a href={path}>Show all issues</a>
          )}
        </div>
      )}
    </>
  );
}
