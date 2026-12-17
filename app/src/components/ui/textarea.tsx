import type { TextareaHTMLAttributes, ReactNode } from 'react';

type Props = {
  id: string;
  label: string;
  hint?: ReactNode;
  mono?: boolean;
} & TextareaHTMLAttributes<HTMLTextAreaElement>;

export function Textarea({ id, label, hint, mono = false, className = '', ...props }: Props) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="ic-label">
        {label}
      </label>
      <textarea
        id={id}
        aria-describedby={hint ? id + '-hint' : undefined}
        {...props}
        className={`ic-input min-h-32 resize-y ${mono ? 'font-mono' : ''} ${className}`}
      />
      {hint ? (
        <p
          id={id + '-hint'}
          className="text-(length:--text-caption) leading-(--text-caption--line-height) font-[var(--font-body)] text-[color:var(--color-muted)] italic"
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}
