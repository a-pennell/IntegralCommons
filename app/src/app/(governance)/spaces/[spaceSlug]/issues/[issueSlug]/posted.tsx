'use client';
import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import styles from './issue-detail.module.css';

// App Router server-action redirects can omit URL fragments. Focus the saved
// contribution once its actual server-rendered content has mounted.
export function Posted() {
  const message = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const el = message.current;
      el?.focus({ preventScroll: true });
      el?.closest('li')?.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <p tabIndex={-1} ref={message} className={styles.posted} role="status">
      <Check size={16} aria-hidden />
      Your perspective was posted
    </p>
  );
}
