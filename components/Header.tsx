import Link from "next/link";

export function Wordmark() {
  return (
    <span className="text-xl font-bold tracking-tight text-navy">
      relief<span className="text-teal">index</span>
    </span>
  );
}

export default function Header() {
  return (
    <header className="border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <Link href="/" aria-label="Relief Index home" className="rounded">
            <Wordmark />
          </Link>
          <span className="rounded-full border border-line px-2 py-0.5 text-[11px] font-semibold text-muted">V0 concept</span>
        </div>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-1 text-sm font-medium sm:gap-3">
          <Link href="/#explore" className="rounded px-2 py-1 text-navy hover:text-teal">Explore needs</Link>
          <Link href="/ai" className="rounded px-2 py-1 text-navy hover:text-teal">Use with AI assistants</Link>
          <span className="rounded-full bg-teal-soft px-3 py-1 text-xs font-semibold text-teal-dark">Team 211 · Cornell Tech</span>
        </nav>
      </div>
    </header>
  );
}
