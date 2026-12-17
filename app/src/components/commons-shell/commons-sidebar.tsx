import { House, Boxes, HandHeart, BookOpen, Users, Clock3, FileUp, Printer } from 'lucide-react';
import type { Route } from 'next';
import type { Destination } from '@/components/shell/workspace';

export function neighborhoodLinks(slug: string): [Destination, ...Destination[]] {
  const root = '/neighborhoods/' + slug;
  return [
    { href: root as Route, label: 'Commons', icon: House },
    { href: (root + '/resources') as Route, label: 'Resources', icon: Boxes },
    { href: (root + '/needs-offers') as Route, label: 'Needs & Offers', icon: HandHeart },
    { href: (root + '/charter') as Route, label: 'Charter', icon: BookOpen },
    { href: (root + '/stewardship') as Route, label: 'Stewardship', icon: Users },
    { href: (root + '/credits') as Route, label: 'Credits', icon: Clock3 },
    { href: (root + '/import') as Route, label: 'Import CSV', icon: FileUp },
    { href: (root + '/print') as Route, label: 'Print summary', icon: Printer },
  ];
}
