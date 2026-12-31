import type { CSSProperties } from "react";

/** A number whose digits turn into place when its `Reveal` appears. */
export function RollingNumber({ children }: { children: string }) {
  return (
    <>
      <span className="sr-only">{children}</span>
      <span aria-hidden className="inline-flex overflow-clip whitespace-pre tabular-nums">
        {[...children].map((digit, index) => (
          <span
            key={index}
            style={{ "--delay": `${index * 60}ms` } as CSSProperties}
            className="seen:animate-roll seen:[animation-delay:var(--delay)]"
          >
            {digit}
          </span>
        ))}
      </span>
    </>
  );
}
