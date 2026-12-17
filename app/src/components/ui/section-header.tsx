import type { ReactNode } from 'react';

/**
 * SectionHeader — used to introduce a section within a broadsheet page.
 * Eyebrow-style label on the left, optional count, optional right slot.
 * Hairline rule below.
 */

type Props = {
  label: string;
  count?: number | string;
  right?: ReactNode;
};

export function SectionHeader({ label, count, right }: Props) {
  return (
    <div className="ic-section">
      <h2>
        {label}
        {count !== undefined && <span className="tabular">{count}</span>}
      </h2>
      {right}
    </div>
  );
}
