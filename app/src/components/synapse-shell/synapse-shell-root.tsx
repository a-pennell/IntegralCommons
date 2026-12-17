'use client';
import type { ReactNode } from 'react';
import { Workspace } from '@/components/shell/workspace';
import { synapseLinks } from './synapse-sidebar';

type Props = {
  children: ReactNode;
  memberHandle: string;
  memberInitials: string;
};

export function SynapseShellRoot({ children, memberHandle, memberInitials }: Props) {
  return (
    <Workspace
      area="Synapse"
      title="Regional food"
      description="Supply and requests"
      switchTo="/"
      switchLabel="All apps"
      entries={synapseLinks}
      memberHandle={memberHandle}
      memberInitials={memberInitials}
    >
      {children}
    </Workspace>
  );
}
