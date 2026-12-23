export default function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading page content"
      className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-5"
    >
      {/* Header skeleton */}
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-xl skeleton-shimmer" />
          <div className="h-4 w-72 max-w-full rounded-lg skeleton-shimmer" />
        </div>
        <div className="hidden sm:block h-10 w-36 rounded-xl skeleton-shimmer" />
      </div>

      {/* 4-Card KPI Strip skeleton */}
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

      {/* Table / content card skeleton */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="h-5 w-36 rounded-lg skeleton-shimmer" />
          <div className="h-9 w-52 max-w-full rounded-xl skeleton-shimmer" />
        </div>
        <div className="space-y-3 pt-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-12 w-full rounded-xl skeleton-shimmer" />
          ))}
        </div>
      </div>
    </div>
  );
}
