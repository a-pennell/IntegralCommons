'use client';

import { ChevronRight, Menu, Search } from 'lucide-react';
import Link from 'next/link';
import type { Route } from 'next';

type Props = {
  area: string;
  root: Route;
  label: string;
  memberInitials: string;
  menuOpen: boolean;
  onMenuClick: () => void;
  onPaletteClick?: (() => void) | undefined;
};

export function Topbar({
  area,
  root,
  label,
  memberInitials,
  menuOpen,
  onMenuClick,
  onPaletteClick,
}: Props) {
  return (
    <header className="ic-top">
      <button
        type="button"
        className="ic-menu"
        aria-haspopup="dialog"
        aria-expanded={menuOpen}
        onClick={onMenuClick}
        aria-label="Open navigation menu"
      >
        <Menu size={21} />
      </button>
      <nav className="ic-breadcrumb" aria-label="Breadcrumb">
        <Link href={root}>{area}</Link>
        <ChevronRight size={15} aria-hidden />
        <span>{label}</span>
      </nav>
      {onPaletteClick && (
        <button
          className="ic-commands"
          type="button"
          onClick={onPaletteClick}
          aria-label="Quick actions ⌘ K"
          title="Open command palette"
          aria-keyshortcuts="Meta+k Control+k"
          aria-haspopup="dialog"
        >
          <Search size={16} aria-hidden />
          <span>Quick actions</span>
          <kbd aria-hidden="true">⌘ K</kbd>
        </button>
      )}
      <Link href="/account" className="ic-avatar" aria-label={memberInitials + ' · Your account'}>
        {memberInitials}
      </Link>
    </header>
  );
}
