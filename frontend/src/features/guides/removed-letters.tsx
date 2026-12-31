type Props = { letters: string; from: number; count: number; caption: string };

/** A stretch of a gene with the letters that go missing, and the same stretch without them. */
export function RemovedLetters({ letters, from, count, caption }: Props) {
  const before = letters.slice(0, from);
  const removed = letters.slice(from, from + count);
  const after = letters.slice(from + count);
  const line = "font-mono text-[clamp(1.05rem,4.7vw,3.75rem)] leading-tight tracking-[0.04em]";
  return (
    <figure>
      <div role="img" aria-label={`${letters}. The letters ${removed} are missing in the variant.`}>
        <p className={line}>
          {before}
          <span className="bg-crimson text-white line-through decoration-2">{removed}</span>
          {after}
        </p>
        <p className={`mt-3 animate-rise text-[#6b6b67] [animation-delay:0.4s] ${line}`}>
          {before}
          {after}
        </p>
      </div>
      <figcaption className="mt-8 max-w-2xl text-ink-soft">{caption}</figcaption>
    </figure>
  );
}
