'use client';
import type { ReactNode } from 'react';
import { Workspace } from '@/components/shell/workspace';
import { neighborhoodLinks } from './commons-sidebar';

type Props = {
  children: ReactNode;
  neighborhoodName: string;
  neighborhoodSlug: string;
  memberCount: number;
  memberHandle: string;
  memberInitials: string;
};

export function CommonsShellRoot({
  children,
  neighborhoodName,
  neighborhoodSlug,
  memberCount,
  memberHandle,
  memberInitials,
}: Props) {
  return (
    <Workspace
      area="Local Commons"
      title={neighborhoodName}
      description={memberCount + (memberCount === 1 ? ' member' : ' members')}
      switchTo="/neighborhoods"
      switchLabel="Browse neighborhoods"
      entries={neighborhoodLinks(neighborhoodSlug)}
      memberHandle={memberHandle}
      memberInitials={memberInitials}
    >
      {children}
    </Workspace>
  );
}
