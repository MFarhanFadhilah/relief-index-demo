import raw from "@/data/opportunities.json";
import type { Opportunity } from "./types";

/** The single source of truth for both the website and the MCP server. */
const OPPORTUNITIES = raw as Opportunity[];

export function getAllOpportunities(): Opportunity[] {
  return OPPORTUNITIES;
}

export function getOpportunity(id: string): Opportunity | undefined {
  const key = id.trim().toLowerCase();
  return OPPORTUNITIES.find((o) => o.id === key);
}

export function sourceDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export type Coverage = {
  totalListings: number;
  disasters: { name: string; count: number }[];
  states: { code: string; count: number }[];
  counties: { name: string; state: string; count: number }[];
  places: { area: string; count: number }[];
  waysToHelp: { way: string; count: number }[];
};

export function getCoverage(): Coverage {
  const tally = <K extends string>(keys: K[]) => {
    const m = new Map<K, number>();
    for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };
  const all = OPPORTUNITIES;
  return {
    totalListings: all.length,
    disasters: tally(all.map((o) => o.disaster)).map(([name, count]) => ({ name, count })),
    states: tally(all.map((o) => o.state)).map(([code, count]) => ({ code, count })),
    counties: tally(all.flatMap((o) => o.counties.map((c) => `${c}|${o.state}`))).map(
      ([k, count]) => {
        const [name, state] = k.split("|");
        return { name: `${name} County`, state, count };
      },
    ),
    places: tally(all.map((o) => o.area)).map(([area, count]) => ({ area, count })),
    waysToHelp: tally(all.flatMap((o) => o.waysToHelp)).map(([way, count]) => ({ way, count })),
  };
}
