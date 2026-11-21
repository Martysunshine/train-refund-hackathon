interface MarkProps {
  size?: number;
  className?: string;
}

/**
 * Brand mark: a train on the progress line, approaching a lime station.
 * Drawn on a 32 px grid; src/app/icon.svg uses the same geometry.
 */
export function LogoMark({ size = 32, className }: MarkProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      <rect width="32" height="32" rx="8" fill="#235640" />
      <path d="M0 10.5h14c4 0 7.2 2.8 8.2 6.9l.6 3.6H0z" fill="#fff" />
      <path
        d="M2 12.7h3v2.6H2zM6.4 12.7h3v2.6h-3zM10.8 12.7h3v2.6h-3zM15.2 12.7h.6c1.8 0 3.3 1 4.1 2.6h-4.7z"
        fill="#235640"
      />
      <path d="M0 23.5h22" stroke="#fff" strokeWidth="1.5" />
      <path d="M22 23.5h10" stroke="#fff" strokeOpacity=".32" strokeWidth="1.5" />
      <circle cx="26.5" cy="23.5" r="2.4" fill="#ddf49c" />
    </svg>
  );
}
