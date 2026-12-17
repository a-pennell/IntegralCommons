import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost';

type Props = {
  variant?: Variant;
} & ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({ variant = 'primary', className = '', ...props }: Props) {
  return <button {...props} className={`ic-btn ic-${variant} ${className}`} />;
}
