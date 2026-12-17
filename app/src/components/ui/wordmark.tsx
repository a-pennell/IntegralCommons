import Link from 'next/link';

export function Wordmark() {
  return (
    <Link href="/" className="ic-wordmark">
      <svg width="32" height="32" viewBox="0 0 36 36" aria-hidden="true" fill="none">
        <g stroke="currentColor" strokeWidth="3.3">
          <path d="M18 33V18C18 9.7 11.3 3 3 3v6c0 8.3 6.7 15 15 15" />
          <path d="M18 33V18C18 9.7 24.7 3 33 3v6c0 8.3-6.7 15-15 15" />
          <path d="M5 32C5 24.5 10.7 19 18 19s13 5.5 13 13" />
        </g>
      </svg>
      Integral Commons
    </Link>
  );
}
