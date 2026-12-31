"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/explore", label: "Explore" },
  { href: "/learn", label: "Learn" },
  { href: "/data", label: "Data" },
  // The footer has this link too, so small screens leave it out here.
  { href: "/about", label: "About", isExtra: true },
];

export function MainNav() {
  return <NavLinks current={usePathname()} />;
}

export function NavLinks({ current }: { current?: string }) {
  return (
    <ul className="flex gap-4 max-[22rem]:gap-3 sm:gap-7">
      {LINKS.map(({ href, label, isExtra }) => (
        <li key={href} className={isExtra ? "max-[30rem]:hidden" : undefined}>
          <Link
            href={href}
            aria-current={current === href || current?.startsWith(`${href}/`) ? "page" : undefined}
            className="inline-flex min-h-11 items-center transition-colors hover:text-crimson-deep aria-[current=page]:text-crimson-deep"
          >
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
