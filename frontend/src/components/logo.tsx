/** Three letters of DNA. The middle one has changed. */
export function LogoMark({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 22 14" className={className} aria-hidden>
      <path d="M0 0h6v6H0zM16 0h6v6h-6z" fill="currentColor" />
      <path d="M8 8h6v6H8z" className="fill-crimson" />
    </svg>
  );
}
