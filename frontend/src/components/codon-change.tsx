const BASE_COLOURS: Record<string, string> = {
  A: "text-base-a",
  C: "text-base-c",
  G: "text-base-g",
  T: "text-base-t",
};

/** The sickle-cell change in the HBB gene: codon 7, GAG (glutamate) to GTG (valine). */
export function CodonChange() {
  return (
    <figure className="rounded-xl border border-line bg-surface p-6">
      <div className="grid grid-cols-2 gap-6">
        <Codon letters="GAG" aminoAcid="Glutamate" note="carries a negative charge" />
        <Codon letters="GTG" aminoAcid="Valine" note="carries no charge" changedIndex={1} />
      </div>
      <figcaption className="mt-6 border-t border-line pt-4 text-sm text-ink-soft">
        One letter in the HBB gene changes. This is the variant behind sickle cell disease.
      </figcaption>
    </figure>
  );
}

function Codon({
  letters,
  aminoAcid,
  note,
  changedIndex,
}: {
  letters: string;
  aminoAcid: string;
  note: string;
  changedIndex?: number;
}) {
  return (
    <div>
      <p className="font-mono text-4xl font-semibold sm:text-5xl" aria-label={letters}>
        {[...letters].map((letter, index) => (
          <span
            key={index}
            aria-hidden
            className={`${BASE_COLOURS[letter]} ${index === changedIndex ? "underline decoration-4 underline-offset-8" : ""}`}
          >
            {letter}
          </span>
        ))}
      </p>
      <p className="mt-5 font-medium">{aminoAcid}</p>
      <p className="text-sm text-ink-soft">{note}</p>
    </div>
  );
}
