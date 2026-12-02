import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import OpenSourceButton from "@/components/OpenSourceButton";
import StatusBadge from "@/components/StatusBadge";
import ViewLogger from "@/components/ViewLogger";
import { getAllOpportunities, getOpportunity, sourceDomain } from "@/lib/opportunities";
import { STALE_REVIEW_NOTE, isStale, reviewedLabel } from "@/lib/review-age";
import { CASH_NOTE, NO_SELF_DEPLOY } from "@/lib/site";
import { WAY_LABELS } from "@/lib/types";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export function generateStaticParams() {
  return getAllOpportunities().map((o) => ({ id: o.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const o = getOpportunity((await params).id);
  return o ? { title: `${o.title} — ${o.organization}`, description: o.summary } : { title: "Listing not found" };
}

function formatDate(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

export default async function OpportunityPage({ params, searchParams }: Props) {
  const o = getOpportunity((await params).id);
  if (!o) notFound();
  const sp = await searchParams;
  const ref = typeof sp.ref === "string" ? sp.ref : undefined;
  const fromAi = ref === "mcp";
  const now = new Date(); // request time: review age is never baked in at build time
  const stale = isStale(o.sourceLastReviewed, now);
  const isDonation = o.waysToHelp.includes("donate_money") || o.waysToHelp.includes("donate_supplies");

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
      <ViewLogger id={o.id} refParam={ref} />
      {fromAi && (
        <div role="status" className="mb-4 flex items-center gap-2 rounded-xl border border-teal/30 bg-teal-soft px-4 py-2.5 text-sm font-medium text-teal-dark">
          <span aria-hidden="true">✦</span> Opened from your AI assistant. Here is the full listing and its original source.
        </div>
      )}
      <Link href="/#explore" className="text-sm font-semibold text-teal hover:underline">← Back to opportunities</Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1.7fr_1fr]">
        <article className="rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-8">
          <p className="eyebrow">Relief Index · Published opportunity</p>
          <h1 className="mt-2 text-3xl font-bold leading-tight text-navy">{o.title}</h1>
          <p className="mt-1 font-medium text-navy">{o.organization}</p>
          <p className="mt-4 text-muted">{o.summary}</p>
          <p className="mt-3 flex flex-wrap gap-2">
            {o.waysToHelp.map((w) => (
              <span key={w} className="rounded-full bg-teal-soft px-3 py-1 text-xs font-semibold text-teal-dark">{WAY_LABELS[w]}</span>
            ))}
            {o.remoteFriendly && <span className="rounded-full bg-page px-3 py-1 text-xs font-semibold text-navy">Remote-friendly</span>}
          </p>

          <dl className="mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2">
            {[
              ["Area", o.area],
              ["Source last reviewed", reviewedLabel(o.sourceLastReviewed, now)],
              ["Active status", <StatusBadge key="s" status={o.activeStatus} />],
              ["Disaster", o.disaster],
            ].map(([k, v]) => (
              <div key={k as string} className="bg-white p-4">
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{k}</dt>
                <dd className="mt-1 font-medium text-navy">{v}</dd>
              </div>
            ))}
          </dl>

          <section aria-labelledby="req-h" className="mt-6">
            <h2 id="req-h" className="text-lg font-semibold text-navy">What to know before helping</h2>
            <ul className="mt-2 space-y-2">
              {o.requirements.length ? (
                o.requirements.map((r) => (
                  <li key={r} className="flex gap-2 rounded-lg bg-page px-3 py-2 font-medium text-navy">
                    <span aria-hidden="true" className="text-teal">•</span>{r}
                  </li>
                ))
              ) : (
                <li className="rounded-lg bg-page px-3 py-2 text-muted">
                  No specific requirements were published in the source. Check the original notice for age limits, registration, costs and lodging.
                </li>
              )}
              <li className="flex gap-2 px-3 py-1 text-sm text-navy"><span aria-hidden="true">⚠︎</span>{NO_SELF_DEPLOY}</li>
              {isDonation && <li className="flex gap-2 px-3 py-1 text-sm text-navy"><span aria-hidden="true">ℹ︎</span>{CASH_NOTE}</li>}
            </ul>
          </section>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <OpenSourceButton id={o.id} href={o.sourceUrl} refParam={ref} />
            <p className="text-sm text-muted">
              Source: <a href={o.sourceUrl} className="font-medium text-navy underline underline-offset-2" target="_blank" rel="noopener noreferrer">{sourceDomain(o.sourceUrl)}</a>
              {o.viaAggregator && <> (via {o.viaAggregator})</>}
            </p>
          </div>
          <section aria-labelledby="checked-h" className="mt-6 border-t border-line pt-4 text-sm text-muted">
            <h2 id="checked-h" className="text-xs font-semibold uppercase tracking-wide text-muted">How we checked</h2>
            <p className="mt-2">Published claim our verifier approved <span className="whitespace-nowrap">(case {o.evidenceCaseId})</span>:</p>
            <blockquote className="mt-1 border-l-4 border-teal/40 bg-page px-3 py-2 italic text-navy">&ldquo;{o.publishedClaim}&rdquo;</blockquote>
            <p className="mt-2 text-xs">{o.verification}</p>
          </section>
        </article>

        <aside aria-labelledby="verify-h" className="h-fit rounded-2xl border border-amber-line bg-amber-panel p-6 lg:sticky lg:top-6">
          <StatusBadge status={o.activeStatus} />
          <h2 id="verify-h" className="mt-3 text-xl font-bold text-navy">Verify before you act</h2>
          <p className="mt-2 text-sm text-navy">
            We confirmed this listing matched its published source on {formatDate(o.sourceLastReviewed)}. We have <strong>not</strong> confirmed that it is still open today.
          </p>
          {stale && (
            <p className="mt-3 rounded-lg border border-amber-line bg-white/60 px-3 py-2 text-sm font-semibold text-amber-ink">{STALE_REVIEW_NOTE}</p>
          )}
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-navy">
            <li>Open the original notice and check that it is still current.</li>
            <li>Contact or register with the organization and wait for confirmation.</li>
            <li>{NO_SELF_DEPLOY}</li>
          </ol>
          {isDonation && <p className="mt-4 text-sm text-amber-ink">{CASH_NOTE}</p>}
        </aside>
      </div>
    </div>
  );
}
