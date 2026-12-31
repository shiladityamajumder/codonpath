import { Suspense, ViewTransition, type ReactNode } from "react";

type Props = { fallback?: ReactNode; children: ReactNode };

/**
 * A part of a page that needs data and may arrive after the rest. It stays out of the page-change
 * animation: two late parts would both start it, and the browser would cancel it.
 */
export function Late({ fallback, children }: Props) {
  return (
    <ViewTransition default="none">
      <Suspense fallback={fallback}>{children}</Suspense>
    </ViewTransition>
  );
}
