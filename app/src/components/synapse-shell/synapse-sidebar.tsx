import { Sprout, Tractor, ClipboardList, ArrowLeftRight } from 'lucide-react';
import type { Destination } from '@/components/shell/workspace';

export const synapseLinks: [Destination, ...Destination[]] = [
  { href: '/synapse', label: 'Overview', icon: Sprout },
  { href: '/synapse/producers', label: 'Producers', icon: Tractor },
  { href: '/synapse/declarations', label: 'Declarations', icon: ClipboardList },
  { href: '/synapse/allocations', label: 'Allocations', icon: ArrowLeftRight },
];
