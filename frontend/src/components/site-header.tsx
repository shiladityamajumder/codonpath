import Link from "next/link";

import { SITE_NAME } from "@/lib/site";

const LINKS = [
  { href: "/learn", label: "Learn" },
  { href: "/data", label: "Data" },
  { href: "/about", label: "About" },
];

export function SiteHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          {SITE_NAME}
        </Link>
        <nav aria-label="Main">
          <ul className="flex gap-5">
            {LINKS.map(({ href, label }) => (
              <li key={href}>
                <Link href={href} className="underline-offset-4 hover:underline">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
