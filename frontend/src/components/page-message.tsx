import type { ReactNode } from "react";

import { SearchBox } from "@/features/search/search-box";

type Props = { title: string; children: ReactNode };

/** A page that has nothing else to show, such as a wrong address. It always offers a search. */
export function PageMessage({ title, children }: Props) {
  return (
    <div className="shell section-space">
      <meta name="robots" content="noindex" />
      <h1 className="max-w-4xl title-xl">{title}</h1>
      <p className="mt-6 mb-10 max-w-xl lead text-ink-soft">{children}</p>
      <div className="max-w-xl">
        <SearchBox />
      </div>
    </div>
  );
}

/** Used when the API has no answer: the thing does not exist, or the server can't be reached. */
export function LoadFailed({ code, message }: { code: string; message: string }) {
  const missing = code.endsWith("_not_found") || code.startsWith("invalid_");
  return (
    <PageMessage title={missing ? "We couldn’t find that" : "This page didn’t load"}>
      {message}
    </PageMessage>
  );
}
