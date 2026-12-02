// Prints a before/after comparison table for the review queries.
// Run: OUT=path.json npx vitest run tests/query-table.test.ts (no-op in npm test unless OUT is set)
import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { searchOpportunities, type SearchInput } from "@/lib/search";

export const QUERIES: [string, SearchInput][] = [
  ["demo1 carpenter Asheville", { query: "I'm a carpenter near Asheville with a free week next month. How can I help with Hurricane Helene recovery?" }],
  ["demo2 remote", { query: "I can only help remotely. Are there disaster relief volunteer roles I can do from home?" }],
  ["demo3 donate San Angelo", { query: "I'd like to donate money to flood recovery in San Angelo, Texas." }],
  ["demo4 lawyer Queens", { query: "I'm a lawyer in Queens — how can I help with disaster recovery?" }],
  ["carpenter helene", { query: "carpenter helene" }],
  ["survivor Helene", { query: "I lost my house in Helene and need food and shelter" }],
  ["lawyer in queens", { query: "lawyer in queens" }],
  ["volunteer in Brooklyn, NY", { query: "volunteer in Brooklyn, NY" }],
  ["Boone + onsite", { location: "Boone", waysToHelp: ["volunteer_onsite"] }],
  ["nurse + Florida", { query: "nurse", location: "Florida" }],
  ["send clothes/water Asheville", { query: "send clothes and water to Asheville" }],
  ["15yo San Angelo", { query: "my 15 year old wants to volunteer in San Angelo" }],
];

it("query table", () => {
  const rows = QUERIES.map(([label, input]) => {
    const r = searchOpportunities(input) as ReturnType<typeof searchOpportunities> & { audience?: string };
    return {
      label,
      total: r.total,
      top5: r.results.slice(0, 5).map((x) => x.id).join(" "),
      alts: r.alternatives?.length ?? 0,
      audience: r.audience ?? "",
      suggestion: (r.suggestion ?? "").slice(0, 90),
    };
  });
  if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(rows, null, 2));
});
