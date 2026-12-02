import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getAllOpportunities, getOpportunity } from "@/lib/opportunities";
import { searchOpportunities } from "@/lib/search";
import { daysSinceReview, isStale, reviewedLabel } from "@/lib/review-age";
import { analyze } from "../scripts/e3-report.mjs";

const BUILD_SCRIPT = readFileSync(new URL("../scripts/build-data.mjs", import.meta.url), "utf8");

/** The build-script source for one listing: from its id line to the next listing. */
function rowSource(id: string): string {
  const start = BUILD_SCRIPT.indexOf(`id: "${id}"`);
  const next = BUILD_SCRIPT.indexOf(`id: "ri-`, start + 5);
  return BUILD_SCRIPT.slice(start, next === -1 ? undefined : next);
}

const CASE_IDS: Record<string, string> = {
  "ri-001": "E2-001", "ri-002": "E2-003", "ri-003": "E2-022", "ri-004": "E2-033", "ri-005": "E2-002",
  "ri-006": "E2-007", "ri-007": "E2-011", "ri-008": "E2-013", "ri-009": "E2-012", "ri-010": "E2-021",
  "ri-011": "E2-026", "ri-012": "E2-031", "ri-013": "E2-036", "ri-014": "E2-038", "ri-015": "E2-039",
  "ri-016": "E2-029", "ri-017": "E2-023", "ri-018": "E2-014", "ri-019": "E2-018", "ri-020": "E2-032",
};

describe("P3.10 traceable evidence", () => {
  it("every listing carries its E2 case id and the approved claim", () => {
    for (const o of getAllOpportunities()) {
      expect(o.evidenceCaseId).toBe(CASE_IDS[o.id]);
      expect(o.publishedClaim.trim().length).toBeGreaterThan(10);
      expect(rowSource(o.id)).toContain(`// claim (${o.evidenceCaseId}): "${o.publishedClaim}"`);
    }
  });
});

describe("P3.11 requirements trace to the approved claim", () => {
  it("every requirement is non-empty and listed in a // req: comment under its claim", () => {
    for (const o of getAllOpportunities()) {
      const src = rowSource(o.id);
      for (const r of o.requirements) {
        expect(r.trim()).not.toBe("");
        expect(src).toContain(`// req: "${r}"`);
      }
      if (!o.requirements.length) expect(src).toContain("// req: (none published in the claim)");
    }
  });

  it("over-reaching requirements and tags are corrected", () => {
    expect(getOpportunity("ri-005")!.requirements).toEqual(["Skilled construction and related support roles"]);
    expect(getOpportunity("ri-015")!.requirements).toEqual(["Volunteers serve in teams", "Preferred service period: 3–7 days"]);
    const ri010 = getOpportunity("ri-010")!;
    expect(ri010.tags).not.toContain("construction");
    expect(ri010.tags).toEqual(expect.arrayContaining(["weatherizing", "light carpentry"]));
    expect(searchOpportunities({ query: "construction" }).results.map((x) => x.id)).not.toContain("ri-010");
    expect(searchOpportunities({ query: "weatherizing" }).results.map((x) => x.id)).toContain("ri-010");
  });
});

describe("P3.12 review age", () => {
  const now = new Date("2026-12-02T15:00:00Z");
  it("computes days since review at request time", () => {
    expect(daysSinceReview("2026-11-11", now)).toBe(21);
    expect(daysSinceReview("2026-11-11", new Date("2026-11-11T23:00:00Z"))).toBe(0);
    expect(reviewedLabel("2026-11-11", now)).toBe("Nov 11, 2026 (21 days ago)");
  });
  it("flags reviews older than 14 days", () => {
    expect(isStale("2026-11-11", now)).toBe(true);
    expect(isStale("2026-11-11", new Date("2026-11-25T12:00:00Z"))).toBe(false); // exactly 14
  });
});

describe("P3.9 E3 report", () => {
  const ev = (o: Record<string, unknown>) => JSON.stringify({ type: "relief_index_event", ...o });
  const lines = [
    // direct session: search → view → open_source after 40s
    ev({ event: "search", sid: "aaaaaaaa", ref: "direct", at: "2026-12-02T10:00:00Z" }),
    ev({ event: "view", sid: "aaaaaaaa", ref: "direct", id: "ri-006", at: "2026-12-02T10:00:20Z" }),
    ev({ event: "open_source", sid: "aaaaaaaa", ref: "direct", id: "ri-006", at: "2026-12-02T10:00:40Z" }),
    // direct session that never opens the source
    ev({ event: "search", sid: "bbbbbbbb", ref: "direct", at: "2026-12-02T10:05:00Z" }),
    // mcp sessions: 10s and 30s → median 20s (one wrapped the way Vercel exports do)
    ev({ event: "view", sid: "cccccccc", ref: "mcp", id: "ri-001", at: "2026-12-02T11:00:00Z" }),
    ev({ event: "open_source", sid: "cccccccc", ref: "mcp", id: "ri-001", at: "2026-12-02T11:00:10Z" }),
    JSON.stringify({ level: "info", message: ev({ event: "view", sid: "dddddddd", ref: "mcp", id: "ri-020", at: "2026-12-02T12:00:00Z" }) }),
    `2026-12-02T12:00:30Z info ${ev({ event: "open_source", sid: "dddddddd", ref: "mcp", id: "ri-020", at: "2026-12-02T12:00:30Z" })}`,
    JSON.stringify({ type: "relief_index_mcp", tool: "search_opportunities", args_summary: {}, total: 3, at: "2026-12-02T11:59:00Z" }),
    ev({ event: "view", ref: "direct", id: "ri-002", at: "2026-12-02T09:00:00Z" }), // no sid → ignored
    "not a log line",
  ];
  it("computes median seconds to open_source per ref", () => {
    const r = analyze(lines);
    expect(r.summary.direct).toEqual({ sessions: 2, reachedOfficialStep: 1, medianSeconds: 40 });
    expect(r.summary.mcp).toEqual({ sessions: 2, reachedOfficialStep: 2, medianSeconds: 20 });
    expect(r.mcpCalls).toEqual({ search_opportunities: 1 });
    expect(r.unsessioned).toBe(1);
  });
});
