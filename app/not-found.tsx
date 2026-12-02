import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <p className="eyebrow">Not found</p>
      <h1 className="mt-2 text-3xl font-bold text-navy">We couldn&apos;t find that listing.</h1>
      <p className="mt-2 text-muted">It may have been removed, or the link is mistyped. Relief Index only shows source-linked listings.</p>
      <Link href="/#explore" className="mt-6 inline-block rounded-xl bg-teal px-5 py-2.5 font-semibold text-white hover:bg-teal-dark">Browse opportunities</Link>
    </div>
  );
}
