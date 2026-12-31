import { HBB_CODING_SEQUENCE } from "@/features/gene-playground/hbb";

/** The sickle cell letter: number 20 is T instead of A. */
const PLACE = 20;

/** Every coding letter of HBB, with the one that causes sickle cell disease. */
export function GeneLetters() {
  const count = HBB_CODING_SEQUENCE.length;
  return (
    <figure>
      <p
        role="img"
        aria-label={`The ${count} letters of HBB. Letter ${PLACE} is marked.`}
        className="font-mono text-sm leading-7 tracking-[0.3em] break-all text-[#6b6b67] sm:text-xl sm:leading-10 sm:tracking-[0.42em]"
      >
        {HBB_CODING_SEQUENCE.slice(0, PLACE - 1)}
        <span className="mr-[0.15em] ml-[-0.15em] inline-block animate-roll rounded-[3px] bg-crimson pl-[0.15em] leading-[1.5] font-semibold tracking-[0.15em] text-white [animation-delay:0.5s] sm:mr-[0.21em] sm:ml-[-0.21em] sm:pl-[0.21em] sm:tracking-[0.21em]">
          T
        </span>
        {HBB_CODING_SEQUENCE.slice(PLACE)}
      </p>
      <figcaption className="mt-6 max-w-2xl text-ink-soft">
        These {count} letters of the HBB gene are the recipe for one protein. In the sickle version,
        letter {PLACE} is T instead of A. All the others are the same.
      </figcaption>
    </figure>
  );
}
