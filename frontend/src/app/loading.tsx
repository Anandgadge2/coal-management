/**
 * Obsidian & Amber Portal Shell Loading Skeleton
 * Keeps the dark sidebar rail (w-[268px] on desktop) and sticky dark top header
 * continuously visible during route transitions so nothing ever flashes white.
 */
export default function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading workspace"
      className="obsidian-app flex min-h-screen obsidian-texture text-neutral-100"
    >
      {/* Persistent Dark Sidebar Skeleton */}
      <aside
        aria-hidden="true"
        className="hidden lg:flex sticky top-0 h-screen w-[268px] shrink-0 flex-col border-r border-white/10 bg-[#0a0a0a] px-4 py-5"
      >
        <div className="flex items-center gap-2.5 px-1 pb-5">
          <div className="h-9 w-9 skeleton-shimmer" />
          <div className="space-y-1.5">
            <div className="h-4 w-24 skeleton-shimmer" />
            <div className="h-2.5 w-16 skeleton-shimmer" />
          </div>
        </div>
        <div className="mb-3 h-10 w-full border border-white/10 skeleton-shimmer" />
        <div className="flex-1 space-y-2 pr-0.5">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="h-10 w-full skeleton-shimmer" />
          ))}
        </div>
        <div className="mt-3 border-t border-white/10 pt-3.5 space-y-2.5">
          <div className="flex items-center gap-2.5 px-1">
            <div className="h-9 w-9 skeleton-shimmer" />
            <div className="flex-1 space-y-1.5">
              <div className="h-3.5 w-24 skeleton-shimmer" />
              <div className="h-3 w-16 skeleton-shimmer" />
            </div>
          </div>
          <div className="h-9 w-full skeleton-shimmer" />
        </div>
      </aside>

      {/* Main Column Skeleton */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Dark Top Header Skeleton */}
        <header
          aria-hidden="true"
          className="sticky top-0 z-30 flex h-[60px] items-center justify-between gap-3 border-b border-white/10 bg-[#080808]/95 px-4 sm:px-6 lg:px-8"
        >
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 skeleton-shimmer lg:hidden" />
            <div className="h-4 w-36 skeleton-shimmer" />
            <div className="hidden md:block h-5 w-24 skeleton-shimmer" />
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden sm:block h-4 w-28 skeleton-shimmer" />
            <div className="h-9 w-24 skeleton-shimmer" />
            <div className="h-9 w-9 skeleton-shimmer" />
            <div className="h-9 w-9 skeleton-shimmer" />
          </div>
        </header>

        {/* Main Content Skeleton */}
        <main className="w-full flex-1 space-y-5 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div className="space-y-2">
              <div className="h-7 w-48 skeleton-shimmer" />
              <div className="h-4 w-72 max-w-full skeleton-shimmer" />
            </div>
            <div className="hidden sm:block h-10 w-36 skeleton-shimmer" />
          </div>

          {/* 4-Card Dark KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="border border-white/10 bg-[#111111] p-4 sm:p-5 space-y-2.5"
              >
                <div className="h-3 w-24 skeleton-shimmer" />
                <div className="h-7 w-28 skeleton-shimmer" />
                <div className="h-3 w-20 skeleton-shimmer" />
              </div>
            ))}
          </div>

          {/* Dark Table / Content Card */}
          <div className="border border-white/10 bg-[#111111] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-2">
              <div className="h-5 w-36 skeleton-shimmer" />
              <div className="h-9 w-52 max-w-full skeleton-shimmer" />
            </div>
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-11 w-full skeleton-shimmer" />
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
