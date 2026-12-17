'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ChevronRight,
  House,
  Layers3,
  Lightbulb,
  List,
  Map,
  MapPin,
  Package,
  Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Resource } from '@/db/schema';
import { ResourceDetailPanel } from './resource-detail-panel';
import styles from './neighborhood-board.module.css';

// Dynamic import keeps the heavy xyflow bundle out of the initial page load.
const ResourceMapCanvas = dynamic(
  () => import('./resource-map-canvas').then((m) => m.ResourceMapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="h-[560px] animate-pulse rounded border border-[color:var(--color-rule)] bg-[color:var(--color-paper-soft)]" />
    ),
  },
);

const RESOURCE_KINDS: Record<string, { label: string; icon: LucideIcon }> = {
  tool: { label: 'Tool', icon: Wrench },
  space: { label: 'Space', icon: House },
  skill: { label: 'Skill', icon: Lightbulb },
  material: { label: 'Material', icon: Layers3 },
  other: { label: 'Other', icon: Package },
};

type Props = {
  resources: Resource[];
  neighborhoodSlug: string;
};

export function ResourcesView({ resources, neighborhoodSlug }: Props) {
  const [view, setView] = useState<'list' | 'map'>('list');
  const [selected, setSelected] = useState<Resource | null>(null);

  // Restore view from sessionStorage across navigations
  useEffect(() => {
    const stored = sessionStorage.getItem('resources-view');
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (stored === 'map') setView('map');
  }, []);

  const switchView = (next: 'list' | 'map') => {
    setView(next);
    setSelected(null);
    sessionStorage.setItem('resources-view', next);
  };

  const handleSelect = useCallback((resource: Resource) => {
    setSelected(resource);
  }, []);

  const handleClose = useCallback(() => {
    setSelected(null);
  }, []);

  return (
    <div>
      <div className={styles.toolbar}>
        <div className={styles.segments} role="group" aria-label="Resource view">
          <button
            type="button"
            onClick={() => switchView('list')}
            aria-pressed={view === 'list'}
            className={styles.segment}
          >
            <List size={16} aria-hidden="true" />
            List
          </button>
          <button
            type="button"
            onClick={() => switchView('map')}
            aria-pressed={view === 'map'}
            className={styles.segment}
          >
            <Map size={16} aria-hidden="true" />
            Map
          </button>
        </div>
        <span className={styles.count}>
          {resources.length} {resources.length === 1 ? 'resource' : 'resources'}
        </span>
      </div>

      {view === 'list' ? (
        resources.length === 0 ? (
          <div className={styles.empty}>
            <span className={styles.rowIcon}>
              <Package size={18} aria-hidden="true" />
            </span>
            <div>
              <h2 className={styles.emptyTitle}>No resources listed yet</h2>
              <p className={styles.emptyText}>
                Add something you can lend, share, or teach to get the registry started.
              </p>
            </div>
          </div>
        ) : (
          <ul className={styles.list}>
            {resources.map((resource) => {
              const kind = RESOURCE_KINDS[resource.kind];
              const KindIcon = kind?.icon ?? Package;
              return (
                <li key={resource.id}>
                  <a
                    href={`/neighborhoods/${neighborhoodSlug}/resources/${resource.id}`}
                    className={styles.row}
                  >
                    <span className={styles.rowIcon} data-kind={resource.kind}>
                      <KindIcon size={18} aria-hidden="true" />
                    </span>
                    <div>
                      <div className={styles.rowDetails}>
                        <span className={styles.rowTitle}>{resource.title}</span>
                        <span className={styles.rowKind}>{kind?.label ?? resource.kind}</span>
                      </div>
                      {resource.description ? (
                        <p className={`${styles.rowDescription} line-clamp-2`}>
                          {resource.description}
                        </p>
                      ) : null}
                      {resource.locationHint ? (
                        <p className={styles.location}>
                          <MapPin size={13} aria-hidden="true" />
                          <span>{resource.locationHint}</span>
                        </p>
                      ) : null}
                    </div>
                    <ChevronRight size={17} aria-hidden="true" className={styles.arrow} />
                  </a>
                </li>
              );
            })}
          </ul>
        )
      ) : (
        <div className="relative">
          {resources.length === 0 ? (
            <div className="flex h-[560px] items-center justify-center rounded border border-[color:var(--color-rule)] bg-[color:var(--color-paper-soft)]">
              <p className="text-(length:--text-small) text-[color:var(--color-muted)]">
                No resources to display on the map.
              </p>
            </div>
          ) : (
            <ResourceMapCanvas resources={resources} onSelect={handleSelect} />
          )}
          {selected ? (
            <ResourceDetailPanel
              resource={selected}
              neighborhoodSlug={neighborhoodSlug}
              onClose={handleClose}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}
