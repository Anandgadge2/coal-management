import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="relative min-h-screen flex items-center justify-center overflow-hidden obsidian-texture px-6 py-24 text-center text-white">
      <img
        src="/pit.webp"
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover object-center opacity-45"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-black/45 to-black/75"
      />
      <div className="relative z-10 max-w-lg space-y-5">
        <p className="font-mono text-7xl sm:text-8xl font-bold tracking-tight text-[#f59723] leading-none">
          404
        </p>
        <h1 className="text-2xl sm:text-4xl font-bold uppercase tracking-tight text-white">
          Resource Not Found
        </h1>
        <p className="text-sm leading-relaxed text-neutral-400">
          The page or dispatch ledger record you requested could not be found. Check the URL or
          return to the CoalFlow operations home page.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center bg-[#f59723] px-7 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-[#e0820f]"
          >
            Return To Base
          </Link>
        </div>
      </div>
    </main>
  );
}
