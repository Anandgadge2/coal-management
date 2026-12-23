export default function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading page content"
      className="w-full px-4 py-6 sm:px-6 lg:px-8 space-y-5"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-xl skeleton-shimmer" />
          <div className="h-4 w-72 max-w-full rounded-lg skeleton-shimmer" />
        </div>
        <div className="hidden sm:block h-10 w-36 rounded-xl skeleton-shimmer" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-2.5"
          >
            <div className="h-3 w-24 rounded skeleton-shimmer" />
            <div className="h-7 w-28 rounded-lg skeleton-shimmer" />
            <div className="h-3 w-20 rounded skeleton-shimmer" />
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-11 w-full rounded-xl skeleton-shimmer" />
        ))}
      </div>
    </div>
  );
}
