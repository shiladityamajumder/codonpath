const USUAL = 664;
const LOST = 50;

/** Lamin A with and without the 50 amino acids that a silent change cuts out. */
export function ShorterProtein() {
  const share = (length: number) => ({ width: `${(length / USUAL) * 100}%` });
  return (
    <figure className="max-w-2xl">
      <p className="mb-2">Usual lamin A</p>
      <div className="h-6 rounded-xs bg-ink" />
      <p className="mt-7 mb-2">With the silent change</p>
      <div className="flex h-6 overflow-hidden rounded-xs bg-ink">
        <span style={share(USUAL - LOST - 18)} />
        <span style={share(LOST)} className="bg-crimson" />
      </div>
      <figcaption className="mt-5 flex items-center gap-3 text-ink-soft">
        <span className="size-3 shrink-0 rounded-xs bg-crimson" />
        {LOST} amino acids near the end are cut out
      </figcaption>
    </figure>
  );
}
