import { RollingNumber } from "@/components/rolling-number";
import { HBB_CODING_SEQUENCE } from "@/features/gene-playground/hbb";

/** If each letter were one millimetre wide. The human genome has about 3 billion letters. */
const SIZES = [
  {
    letters: String(HBB_CODING_SEQUENCE.length),
    text: "letters hold the code of HBB. If each were one millimetre wide, they would be 44 centimetres long.",
  },
  {
    letters: "3 billion",
    text: "letters are in one full set of human DNA. At one millimetre each, they would reach across 3,000 kilometres.",
  },
  { letters: "2", text: "full sets are in most of your cells, one from each parent." },
];

export function SizeList() {
  return (
    <dl className="border-t border-line">
      {SIZES.map(({ letters, text }) => (
        <div
          key={letters}
          className="grid items-baseline gap-x-8 gap-y-2 border-b border-line py-7 sm:grid-cols-[13rem_1fr]"
        >
          <dt className="text-4xl font-medium tracking-tighter sm:text-5xl">
            <RollingNumber>{letters}</RollingNumber>
          </dt>
          <dd className="lead text-ink-soft">{text}</dd>
        </div>
      ))}
    </dl>
  );
}
