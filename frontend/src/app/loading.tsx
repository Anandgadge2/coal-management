/**
 * Lightweight Root Loading Indicator (No Sidebar Flash)
 * Used across both public marketing pages and authenticated routes so
 * unauthenticated visitors never see a fake sidebar skeleton.
 */
export default function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading page"
      className="obsidian-app min-h-screen obsidian-texture text-neutral-100"
    >
      {/* Slim animated amber progress bar pinned to the top edge */}
      <div className="fixed inset-x-0 top-0 z-50 h-[3px] bg-[#f59723]/20 overflow-hidden">
        <div className="h-full w-2/5 bg-[#f59723] animate-pulse" />
      </div>

      {/* Subtle centered loader (no fake sidebar or full-page block) */}
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="flex items-center gap-3 border border-white/10 bg-[#111111] px-5 py-3.5 shadow-sm">
          <span
            aria-hidden="true"
            className="h-4 w-4 rounded-full border-2 border-[#f59723]/30 border-t-[#f59723] animate-spin"
          />
          <span className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-300">
            Loading…
          </span>
        </div>
      </div>
    </div>
  );
}
