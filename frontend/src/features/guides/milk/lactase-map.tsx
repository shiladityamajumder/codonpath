/** Places on chromosome 2, GRCh38. Source: MANE 1.5, NM_002299.4 and NM_005915.6. */
export const LETTER = 135851076;
export const LACTASE = {
  name: "LCT",
  start: 135787850,
  end: 135837184,
  codingEnd: 135837169,
  exons: [
    135836530, 135833111, 135829593, 135823901, 135822020, 135817341, 135812311, 135808443,
    135807128, 135804767, 135803930, 135800607, 135798029, 135794641, 135790658, 135789571,
    135787850,
  ],
};
export const NEIGHBOUR = {
  name: "MCM6",
  start: 135839626,
  end: 135876443,
  exons: [
    135876259, 135872697, 135870251, 135868611, 135866563, 135866132, 135865013, 135862607,
    135859301, 135857897, 135856728, 135852787, 135851402, 135848053, 135846237, 135844545,
    135839626,
  ],
};

const FROM = 135878000;
const LENGTH = FROM - 135786000;
/** Both genes are read towards lower numbers, so the drawing runs that way too. */
const place = (position: number) => `${((FROM - position) / LENGTH) * 100}%`;

/** The two genes to scale, with the letter that sits in one and controls the other. */
export function LactaseMap() {
  return (
    <figure>
      <div
        role="img"
        aria-label="A map of two neighbouring genes. The letter sits inside the first gene, MCM6. The lactase gene, LCT, begins about 14,000 letters later."
        className="relative h-60 sm:h-72"
      >
        <span className="absolute inset-x-0 top-1/2 h-px bg-[#8b8b87]" />
        {[NEIGHBOUR, LACTASE].map(({ name, start, end, exons }) => (
          <div key={name}>
            <span
              className="absolute top-1/2 h-1.5 -translate-y-1/2 bg-[#8b8b87]"
              style={{ left: place(end), right: `calc(100% - ${place(start)})` }}
            />
            {exons.map((position) => (
              <span
                key={position}
                className={`absolute top-1/2 h-12 w-[3px] -translate-y-1/2 sm:h-16 sm:w-1.5 ${name === "LCT" ? "bg-ink" : "bg-[#8b8b87]"}`}
                style={{ left: place(position) }}
              />
            ))}
            <p
              className="absolute top-[calc(50%+3rem)] leading-snug"
              style={{ left: place(end), right: `calc(100% - ${place(start)})` }}
            >
              <span className="font-medium sm:text-xl">{name}</span>
              <span className="block text-sm text-ink-soft sm:text-base">
                {name === "LCT" ? "Makes lactase" : "Has another job"}
              </span>
            </p>
          </div>
        ))}
        <div className="absolute inset-y-0" style={{ left: place(LETTER) }}>
          <span className="absolute top-8 bottom-[calc(50%-2.75rem)] w-1 -translate-x-1/2 animate-appear bg-crimson ring-2 ring-paper sm:top-10" />
          <p className="absolute -translate-x-1/2 font-mono text-xl font-medium whitespace-nowrap text-crimson sm:text-2xl">
            C → T
          </p>
        </div>
      </div>
      <figcaption className="mt-6 max-w-2xl text-ink-soft">
        A piece of chromosome 2, drawn to scale. The upright bars are the parts of each gene that
        are kept in its message. The letter sits about 14,000 letters before the lactase gene.
      </figcaption>
    </figure>
  );
}
