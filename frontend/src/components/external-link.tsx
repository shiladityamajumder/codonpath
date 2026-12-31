import type { ReactNode } from "react";

import { ArrowOut } from "./icons";

export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5">
      <span className="text-link">{children}</span>
      <ArrowOut />
      <span className="sr-only">(opens a new tab)</span>
    </a>
  );
}
