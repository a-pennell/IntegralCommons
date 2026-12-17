'use client';

import { useRef, useState, useEffect, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import type { Route } from 'next';
import Link from 'next/link';
import { LayoutGrid, ChevronsUpDown, X, type LucideIcon } from 'lucide-react';
import { Wordmark } from '@/components/ui/wordmark';
import { Topbar } from './topbar';
import { CommandPalette } from './command-palette';

export type Destination = { href: Route; label: string; icon: LucideIcon };
type Props = {
  children: ReactNode;
  area: string;
  title: string;
  description: string;
  switchTo: Route;
  switchLabel: string;
  memberInitials: string;
  memberHandle: string;
  spaceSlug?: string;
  entries: [Destination, ...Destination[]];
};

export function Workspace({
  children,
  area,
  title,
  description,
  switchTo,
  switchLabel,
  memberHandle,
  memberInitials,
  spaceSlug,
  entries,
}: Props) {
  const path = usePathname();
  const [palette, setPalette] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);
  const root = entries[0];
  const current =
    entries.find((e) => path === e.href) ??
    entries.slice(1).find((e) => path.startsWith(e.href + '/')) ??
    root;
  const SwitchIcon = root.icon;

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handle = () => {
      if (mq.matches) menu.current?.close();
    };
    mq.addEventListener('change', handle);
    return () => mq.removeEventListener('change', handle);
  }, []);

  useEffect(() => {
    if (!spaceSlug) return;
    const jump = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        menu.current?.close();
        setPalette((open) => !open);
      }
    };
    document.addEventListener('keydown', jump);
    return () => document.removeEventListener('keydown', jump);
  }, [spaceSlug]);

  const sidebar = (
    <aside
      className="ic-sidebar"
      onClick={(e) => {
        if (e.target instanceof Element && e.target.closest('a')) menu.current?.close();
      }}
    >
      <div className="ic-brandbar">
        <Wordmark />
        <button
          type="button"
          className="ic-close"
          aria-label="Close navigation menu"
          onClick={() => menu.current?.close()}
        >
          <X size={20} />
        </button>
      </div>
      <Link href={switchTo} className="ic-switch" title={switchLabel}>
        <span className="ic-switch-art">
          <SwitchIcon size={19} />
        </span>
        <span>
          <strong>{title}</strong>
          <small>{description}</small>
          <span className="sr-only"> {switchLabel}</span>
        </span>
        <ChevronsUpDown size={16} aria-hidden />
      </Link>
      <nav aria-label={area + ' sections'}>
        <div className="eyebrow">{area}</div>
        {entries.map(({ icon: Icon, href, label }) => (
          <Link key={href} href={href} aria-current={href === current.href ? 'page' : undefined}>
            <Icon size={18} strokeWidth={1.8} aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
      <div className="ic-foot">
        <Link href="/">
          <LayoutGrid size={18} aria-hidden /> All apps
        </Link>
        <Link href="/account">@{memberHandle}</Link>
      </div>
    </aside>
  );

  return (
    <div className="ic-workspace">
      <a className="ic-skip" href="#workspace-content">
        Skip to content
      </a>
      <div className="ic-dock">{sidebar}</div>
      <dialog
        className="ic-drawer"
        aria-label="Navigation menu"
        ref={menu}
        onClose={() => setDrawer(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) menu.current?.close();
        }}
      >
        {sidebar}
      </dialog>
      <div className="ic-pane">
        <Topbar
          area={area}
          root={root.href}
          label={current.label}
          memberInitials={memberInitials}
          menuOpen={drawer}
          onMenuClick={() => {
            menu.current?.showModal();
            setDrawer(true);
          }}
          onPaletteClick={spaceSlug ? () => setPalette(true) : undefined}
        />
        <div id="workspace-content" tabIndex={-1}>
          {children}
        </div>
      </div>
      {palette && spaceSlug && (
        <CommandPalette spaceSlug={spaceSlug} onClose={() => setPalette(false)} />
      )}
    </div>
  );
}
