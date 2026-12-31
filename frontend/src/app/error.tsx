"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="shell section-space">
      <h1 className="max-w-4xl title-xl">Something went wrong</h1>
      <p className="mt-6 mb-10 max-w-xl lead text-ink-soft">
        This page didn’t load. The mistake is on our side.
      </p>
      <button type="button" onClick={reset} className="button-main">
        Try again
      </button>
    </div>
  );
}
