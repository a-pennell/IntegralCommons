import type { InputHTMLAttributes, ReactNode } from 'react';

type Props = {
  id: string;
  label: string;
  hint?: ReactNode;
} & InputHTMLAttributes<HTMLInputElement>;

export function Field({ id, label, hint, className = '', ...inputProps }: Props) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="ic-label">
        {label}
      </label>
      <input
        id={id}
        aria-describedby={hint ? id + '-hint' : undefined}
        {...inputProps}
        className={`ic-input ${className}`}
      />
      {hint ? (
        <p
          id={id + '-hint'}
          className="text-(length:--text-caption) leading-(--text-caption--line-height) font-[var(--font-body)] text-[color:var(--color-muted)]"
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}
