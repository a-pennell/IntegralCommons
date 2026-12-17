'use client';
import type { ReactNode } from 'react';
import { Workspace } from '@/components/shell/workspace';
import { governanceLinks } from './sidebar';

type Props = {
  children: ReactNode;
  spaceName: string;
  spaceSlug: string;
  memberCount: number;
  convening: 'in_session' | 'in_recess';
  memberHandle: string;
  memberInitials: string;
};

export function ShellRoot({
  children,
  spaceName,
  spaceSlug,
  memberCount,
  convening,
  memberHandle,
  memberInitials,
}: Props) {
  return (
    <Workspace
      area="CommonGround"
      title={spaceName}
      description={
        memberCount +
        (memberCount === 1 ? ' member' : ' members') +
        ' · ' +
        (convening === 'in_session' ? 'In session' : 'In recess')
      }
      switchTo="/spaces"
      switchLabel="Switch space"
      spaceSlug={spaceSlug}
      entries={governanceLinks(spaceSlug)}
      memberHandle={memberHandle}
      memberInitials={memberInitials}
    >
      {children}
    </Workspace>
  );
}
