"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/data", label: "Data" },
  { href: "/about", label: "About" },
];

export function MainNav() {
  return <NavLinks current={usePathname()} />;
}

export function NavLinks({ current }: { current?: string }) {
  return (
    <ul className="flex gap-5 sm:gap-7">
      {LINKS.map(({ href, label }) => (
        <li key={href}>
          <Link
            href={href}
            aria-current={current === href ? "page" : undefined}
            className="inline-flex min-h-11 items-center transition-colors hover:text-crimson aria-[current=page]:text-crimson"
          >
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
