/** Holds the page's shape while the data is on its way. */
export function PageLoading() {
  return (
    <div className="shell section-space" role="status">
      <span className="sr-only">Loading</span>
      <div className="animate-pulse space-y-6 motion-reduce:animate-none">
        <div className="h-6 w-40 rounded bg-line" />
        <div className="h-20 max-w-3xl rounded bg-line" />
        <div className="h-6 max-w-xl rounded bg-line" />
        <div className="mt-16 h-80 rounded-xl bg-line" />
      </div>
    </div>
  );
}
