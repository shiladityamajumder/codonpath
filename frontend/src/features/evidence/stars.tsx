/** ClinVar's review stars, from 0 to 4. */
export function Stars({ count }: { count: number }) {
  return (
    <span
      className="inline-flex gap-0.5 align-[-0.1em]"
      role="img"
      aria-label={`${count} of 4 stars`}
    >
      {[1, 2, 3, 4].map((star) => (
        <svg key={star} viewBox="0 0 16 16" className="size-4" aria-hidden>
          <path
            d="m8 1.5 2 4.3 4.7.5-3.5 3.2 1 4.6L8 11.8l-4.2 2.3 1-4.6L1.3 6.3 6 5.8z"
            className={star <= count ? "fill-current" : "fill-none stroke-current opacity-40"}
          />
        </svg>
      ))}
    </span>
  );
}
