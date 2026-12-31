const STROKE = { fill: "none", stroke: "currentColor", strokeWidth: 1.75 } as const;

type Props = { className?: string };

export function ArrowRight({ className = "size-4" }: Props) {
  return (
    <svg viewBox="0 0 16 16" className={className} {...STROKE} aria-hidden>
      <path d="M2 8h11M8.5 3.5 13 8l-4.5 4.5" />
    </svg>
  );
}

/** For links that leave the site. */
export function ArrowOut({ className = "size-3.5" }: Props) {
  return (
    <svg viewBox="0 0 16 16" className={className} {...STROKE} aria-hidden>
      <path d="M4 12 12 4M5.5 4H12v6.5" />
    </svg>
  );
}

export function SearchIcon({ className = "size-4" }: Props) {
  return (
    <svg viewBox="0 0 16 16" className={className} {...STROKE} aria-hidden>
      <circle cx="7" cy="7" r="4.75" />
      <path d="m10.5 10.5 4 4" />
    </svg>
  );
}

export function CloseIcon({ className = "size-5" }: Props) {
  return (
    <svg viewBox="0 0 16 16" className={className} {...STROKE} aria-hidden>
      <path d="m3 3 10 10M13 3 3 13" />
    </svg>
  );
}

export function ExpandIcon({ className = "size-4" }: Props) {
  return (
    <svg viewBox="0 0 16 16" className={className} {...STROKE} aria-hidden>
      <path d="M6 2H2v4M10 2h4v4M6 14H2v-4M10 14h4v-4" />
    </svg>
  );
}

export function PlusIcon({ className = "size-4" }: Props) {
  return (
    <svg viewBox="0 0 16 16" className={className} {...STROKE} aria-hidden>
      <path d="M8 2.5v11M2.5 8h11" />
    </svg>
  );
}

export function MinusIcon({ className = "size-4" }: Props) {
  return (
    <svg viewBox="0 0 16 16" className={className} {...STROKE} aria-hidden>
      <path d="M2.5 8h11" />
    </svg>
  );
}
