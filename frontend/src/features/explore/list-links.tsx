import Link from "next/link";

import { pageNumbers } from "./lists";

const BOX =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border px-3 transition-colors";
const LINK = `${BOX} border-line bg-surface hover:border-ink`;
const CURRENT = `${BOX} border-ink bg-ink text-white`;

type Props = { label: string; links: { name: string; href: string }[]; current?: string };

/** Boxes that lead to the parts of a long list, such as A to Z. */
export function PartLinks({ label, links, current }: Props) {
  return (
    <nav aria-label={label}>
      <ul className="flex flex-wrap gap-2">
        {links.map(({ name, href }) => (
          <li key={href}>
            <Link
              href={href}
              prefetch={false}
              aria-current={name === current ? "page" : undefined}
              className={name === current ? CURRENT : LINK}
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Links to the other pages of a list. Shows nothing when there is only one. */
export function PageLinks({ href, page, count }: { href: string; page: number; count: number }) {
  if (count === 1) return null;
  return (
    <nav aria-label="Pages" className="mt-10">
      <ul className="flex flex-wrap items-center gap-2">
        {pageNumbers(page, count).map((item, index) => (
          <li key={item === "gap" ? `gap-${index}` : item}>
            {item === "gap" ? (
              <span className="px-1 text-ink-soft">…</span>
            ) : (
              <Link
                href={item === 1 ? href : `${href}?page=${item}`}
                prefetch={false}
                aria-label={`Page ${item}`}
                aria-current={item === page ? "page" : undefined}
                className={item === page ? CURRENT : LINK}
              >
                {item}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
