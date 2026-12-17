import { PanelsTopLeft, MessagesSquare, Vote, Users, History, Settings2 } from 'lucide-react';
import type { Route } from 'next';
import type { Destination } from './workspace';

export function governanceLinks(slug: string): [Destination, ...Destination[]] {
  const space = '/spaces/' + slug;
  return [
    { href: space as Route, label: 'Dashboard', icon: PanelsTopLeft },
    { href: (space + '/issues') as Route, label: 'Issues', icon: MessagesSquare },
    { href: (space + '/referenda') as Route, label: 'Referenda', icon: Vote },
    { href: (space + '/delegations') as Route, label: 'Delegations', icon: Users },
    { href: (space + '/timeline') as Route, label: 'Timeline', icon: History },
    { href: (space + '/settings') as Route, label: 'Settings', icon: Settings2 },
  ];
}
