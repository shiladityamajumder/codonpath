import Link from "next/link";
import type { ReactNode } from "react";

/** Honest placeholder for pages we have not built yet. Delete it once phase 5 is finished. */
export function ComingSoon({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="max-w-prose">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-4 text-lg text-ink-soft">{children}</p>
      <p className="mt-8">
        <Link href="/" className="text-brand underline underline-offset-4">
          Back to search
        </Link>
      </p>
    </div>
  );
}
