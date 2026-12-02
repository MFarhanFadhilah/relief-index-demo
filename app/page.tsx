import Link from "next/link";
import OpportunityCard, { shortArea } from "@/components/OpportunityCard";
import SearchLogger from "@/components/SearchLogger";
import StatusBadge from "@/components/StatusBadge";
import { getOpportunity } from "@/lib/opportunities";
import { regionLabel, searchOpportunities, type SearchHit, type SearchOutput } from "@/lib/search";
import { CASH_NOTE, SURVIVOR_REFERRAL } from "@/lib/site";
import { DISASTERS, DISASTER_SHORT, WAYS_TO_HELP, WAY_LABELS, type WayToHelp } from "@/lib/types";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function hrefWith(sp: SP, patch: Record<string, string | undefined>): string {
  const p = new URLSearchParams();
  for (const k of ["location", "q", "way", "disaster", "remote", "ref"]) {
    const v = k in patch ? patch[k] : one(sp[k]);
    if (v) p.set(k, v);
  }
  const s = p.toString();
  return `/${s ? `?${s}` : ""}#explore`;
}

/** Website wording for search suggestions (they are written for MCP clients). */
function siteSuggestion(text: string): string {
  return text
    .replace(/ \(in "alternatives", not matches\)/, " (shown below, not as matches)")
    .replace(/"alternatives" lists/g, "below are");
}

function alternativesHeading(res: SearchOutput): string {
  const i = res.interpreted;
  if (i.waysToHelp.includes("donate_supplies")) return "Donate money instead — these are not supply requests";
  if (i.location && i.locationMatches) return `Other ways to help in ${i.location} — not matched to your search`;
  return "Not local — ways to help from anywhere";
}

/** When a town or county was named, split nearby matches from region-only ones. */
function groupByCloseness(res: SearchOutput): { heading?: string; items: SearchHit[] }[] {
  if (res.interpreted.locationLevel !== "local") return [{ items: res.results }];
  const near = res.results.filter((o) => o.locationMatch === "town" || o.locationMatch === "county");
  const groups: { heading?: string; items: SearchHit[] }[] = [];
  if (near.length) groups.push({ heading: `In or near ${res.interpreted.location}`, items: near });
  const elsewhere = new Map<string, SearchHit[]>();
  for (const o of res.results) {
    if (near.includes(o)) continue;
    const label = regionLabel(o);
    elsewhere.set(label, [...(elsewhere.get(label) ?? []), o]);
  }
  for (const [label, items] of elsewhere) groups.push({ heading: `Elsewhere in ${label}`, items });
  return groups;
}

export default async function Home({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const location = one(sp.location).trim();
  const q = one(sp.q).trim();
  const wayParam = one(sp.way);
  const way = (WAYS_TO_HELP as string[]).includes(wayParam) ? (wayParam as WayToHelp) : undefined;
  const disasterParam = one(sp.disaster);
  const disaster = DISASTERS.find((d) => DISASTER_SHORT[d] === disasterParam);
  const remote = one(sp.remote) === "1";

  const res = searchOpportunities({
    location: location || undefined,
    query: q || undefined,
    waysToHelp: way ? [way] : undefined,
    disaster,
    remoteOnly: remote,
    limit: 20,
  });
  const filtered = Boolean(location || q || way || disaster || remote);
  const ref = one(sp.ref).slice(0, 32);
  const sample = getOpportunity("ri-016");

  return (
    <>
      {/* Hero */}
      <section className="mx-auto grid max-w-6xl gap-8 px-4 pb-8 pt-12 sm:px-6 lg:grid-cols-[1.5fr_1fr] lg:pt-16">
        <div>
          <p className="eyebrow">A clearer path from wanting to help to taking action</p>
          <h1 className="mt-3 text-4xl font-bold leading-tight tracking-tight text-navy sm:text-5xl">
            Find where your help is needed.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-muted">
            Discover published disaster-relief requests, donation requirements, and volunteer opportunities. Know the source. Understand the next step.
          </p>
        </div>
        <div className="flex flex-col gap-3" aria-label="How listings work">
          {sample && (
            <Link href={`/opportunities/${sample.id}`} className="rounded-2xl border border-line bg-white p-4 shadow-sm hover:border-teal/50">
              <p className="eyebrow">Published request</p>
              <p className="mt-1 font-semibold text-navy">{sample.title}</p>
              <p className="text-sm text-muted">{sample.organization} · {shortArea(sample)}</p>
              <div className="mt-2"><StatusBadge status={sample.activeStatus} /></div>
            </Link>
          )}
          <div className="rounded-2xl border border-amber-line bg-amber-panel p-4">
            <p className="text-[0.72rem] font-bold uppercase tracking-[0.08em] text-amber-ink">Before you act</p>
            <p className="mt-1 text-sm text-navy">
              Always confirm with the original organization. Publication date is not confirmation of availability.
            </p>
          </div>
        </div>
      </section>

      {/* Search */}
      <section id="explore" aria-labelledby="explore-h" className="mx-auto max-w-6xl scroll-mt-4 px-4 sm:px-6">
        <h2 id="explore-h" className="sr-only">Search opportunities</h2>
        <form method="get" action="/#explore" className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
          <div className="grid gap-3 md:grid-cols-[1.3fr_1fr_1fr_auto]">
            <div>
              <label htmlFor="location" className="mb-1 block text-xs font-semibold text-muted">Location</label>
              <input id="location" name="location" defaultValue={location} placeholder="Town, county or state — e.g. Asheville, NC"
                className="w-full rounded-xl border border-line px-3 py-2.5 text-navy placeholder:text-muted/70" />
            </div>
            <div>
              <label htmlFor="q" className="mb-1 block text-xs font-semibold text-muted">Skills or keywords (optional)</label>
              <input id="q" name="q" defaultValue={q} placeholder="e.g. construction, phone, warehouse"
                className="w-full rounded-xl border border-line px-3 py-2.5 text-navy placeholder:text-muted/70" />
            </div>
            <div>
              <label htmlFor="way" className="mb-1 block text-xs font-semibold text-muted">Ways to help</label>
              <select id="way" name="way" defaultValue={way ?? ""} className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-navy">
                <option value="">All ways to help</option>
                {WAYS_TO_HELP.map((w) => <option key={w} value={w}>{WAY_LABELS[w]}</option>)}
              </select>
            </div>
            <div className="flex items-end">
              <button type="submit" className="w-full rounded-xl bg-teal px-5 py-2.5 font-semibold text-white hover:bg-teal-dark">
                Search opportunities →
              </button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <label className="flex items-center gap-2">
              <span className="font-semibold text-muted">Disaster</span>
              <select name="disaster" defaultValue={disaster ? DISASTER_SHORT[disaster] : ""} className="rounded-lg border border-line bg-white px-2 py-1.5">
                <option value="">All</option>
                {DISASTERS.map((d) => <option key={d} value={DISASTER_SHORT[d]}>{d}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="remote" value="1" defaultChecked={remote} className="h-4 w-4 accent-teal" />
              <span className="font-medium text-navy">Remote-friendly only</span>
            </label>
            {filtered && <Link href="/#explore" className="text-teal underline-offset-2 hover:underline">Clear all</Link>}
          </div>
        </form>
        <p className="mt-2 text-sm text-muted">
          Need help yourself after a disaster? Call or text <strong className="text-navy">211</strong> or visit{" "}
          <a href="https://www.disasterassistance.gov/" className="font-semibold text-teal underline" target="_blank" rel="noopener noreferrer">DisasterAssistance.gov</a>.
        </p>

        <nav aria-label="Filter by way to help" className="mt-4 flex flex-wrap gap-2">
          {[undefined, ...WAYS_TO_HELP].map((w) => {
            const active = w === way;
            return (
              <Link key={w ?? "all"} href={hrefWith(sp, { way: w })} aria-current={active ? "true" : undefined}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${active ? "border-teal bg-teal text-white" : "border-line bg-white text-navy hover:border-teal/60"}`}>
                {w ? WAY_LABELS[w] : "All opportunities"}
              </Link>
            );
          })}
        </nav>
        <nav aria-label="Filter by disaster" className="mt-2 flex flex-wrap gap-2">
          {[undefined, ...DISASTERS].map((d) => {
            const active = d === disaster;
            return (
              <Link key={d ?? "all"} href={hrefWith(sp, { disaster: d ? DISASTER_SHORT[d] : undefined })} aria-current={active ? "true" : undefined}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${active ? "border-navy bg-navy text-white" : "border-line bg-white text-muted hover:border-navy/40"}`}>
                {d ? DISASTER_SHORT[d] : "All disasters"}
              </Link>
            );
          })}
        </nav>
      </section>

      <SearchLogger
        location={location.slice(0, 60)}
        way={way ?? ""}
        disaster={disaster ? DISASTER_SHORT[disaster] : ""}
        remote={remote}
        queryLength={q.length}
        count={res.total}
        refParam={ref}
      />
      {/* Results */}
      <section aria-labelledby="results-h" className="mx-auto mt-8 max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="results-h" className="text-2xl font-bold text-navy">Published ways to help</h2>
          <p className="text-sm text-muted" aria-live="polite">
            {res.total} {res.total === 1 ? "listing" : "listings"}{filtered ? " match" : ""} · every listing links to its original source
          </p>
        </div>

        {res.total > 0 ? (
          groupByCloseness(res).map((g) => (
            <div key={g.heading ?? "all"} className="mt-4">
              {g.heading && <h3 className="mb-3 mt-6 text-lg font-semibold text-navy">{g.heading}</h3>}
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {g.items.map((o) => <OpportunityCard key={o.id} o={o} />)}
              </ul>
            </div>
          ))
        ) : (
          <div className="mt-4 rounded-2xl border border-amber-line bg-amber-panel p-5">
            {res.audience === "survivor" ? (
              <>
                <p className="font-semibold text-navy">It sounds like you may need help yourself.</p>
                <p className="mt-1 text-sm text-navy">{SURVIVOR_REFERRAL}</p>
              </>
            ) : res.interpreted.waysToHelp.includes("donate_supplies") ? (
              <>
                <p className="font-semibold text-navy">No verified supply requests right now. Organizations often prefer cash; confirm before shipping anything.</p>
                <p className="mt-1 text-sm text-muted">{CASH_NOTE} <Link className="font-semibold text-teal underline" href={hrefWith(sp, { way: "donate_money" })}>See donation options →</Link></p>
              </>
            ) : (
              <>
                <p className="font-semibold text-navy">No published listings match this search.</p>
                {res.suggestion && <p className="mt-1 text-sm text-muted">{siteSuggestion(res.suggestion)}</p>}
                <p className="mt-2 text-sm"><Link href="/#explore" className="font-semibold text-teal underline">Show all listings</Link></p>
              </>
            )}
          </div>
        )}

        {res.alternatives && res.alternatives.length > 0 && (
          <div className="mt-8">
            <h3 className="text-lg font-semibold text-navy">{alternativesHeading(res)}</h3>
            <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {res.alternatives.map((o) => <OpportunityCard key={o.id} o={o} />)}
            </ul>
          </div>
        )}
      </section>
    </>
  );
}
