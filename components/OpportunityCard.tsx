import Link from "next/link";
import StatusBadge from "./StatusBadge";
import { WAY_LABELS, type Opportunity } from "@/lib/types";

export function shortArea(o: Opportunity): string {
  return o.area.replace(/ Count(y|ies)/, " Co.");
}

export default function OpportunityCard({ o }: { o: Opportunity & { warnings?: string[] } }) {
  return (
    <li className="list-none">
      <Link
        href={`/opportunities/${o.id}`}
        className="group flex h-full flex-col gap-2 rounded-2xl border border-line bg-white p-5 shadow-sm transition hover:border-teal/50 hover:shadow-md"
      >
        <p className="eyebrow line-clamp-1">
          {shortArea(o)} · {o.waysToHelp.map((w) => WAY_LABELS[w]).join(" / ")}
        </p>
        <h3 className="text-lg font-semibold leading-snug text-navy group-hover:text-teal-dark">{o.title}</h3>
        <p className="line-clamp-2 text-sm text-muted">{o.summary}</p>
        {o.warnings?.map((w) => (
          <p key={w} className="rounded-lg border border-amber-line bg-amber-panel px-2.5 py-1 text-xs font-semibold text-amber-ink">
            <span aria-hidden="true">⚠︎ </span>{w}
          </p>
        ))}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          <span className="text-sm font-medium text-navy">{o.organization}</span>
          <StatusBadge status={o.activeStatus} />
        </div>
      </Link>
    </li>
  );
}
