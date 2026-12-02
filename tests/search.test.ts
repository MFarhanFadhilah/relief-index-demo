import { describe, expect, it } from "vitest";
import { searchOpportunities } from "@/lib/search";
import { getAllOpportunities } from "@/lib/opportunities";

const ids = (r: { results: { id: string }[] }) => r.results.map((x) => x.id);

describe("dataset", () => {
  it("has exactly the 20 verified seed listings, all not confirmed active", () => {
    const all = getAllOpportunities();
    expect(all).toHaveLength(20);
    expect(new Set(all.map((o) => o.id)).size).toBe(20);
    for (const o of all) {
      expect(o.activeStatus).toBe("not_confirmed");
      expect(o.sourceLastReviewed).toBe("2026-11-11");
      expect(o.sourceUrl).toMatch(/^https:\/\//);
    }
  });
});

describe("searchOpportunities", () => {
  it('"Asheville construction" includes CORE, Fuller Center and Hearts With Hands', () => {
    const r = searchOpportunities({ query: "Asheville construction" });
    const orgs = r.results.map((x) => x.organization);
    expect(orgs).toContain("Community Organized Relief Efforts (CORE)");
    expect(orgs).toContain("Fuller Center Disaster ReBuilders");
    expect(orgs).toContain("Hearts With Hands");
    // nothing outside western NC
    expect(r.results.every((x) => x.state === "NC")).toBe(true);
  });

  it("carpenter near Asheville (natural language) ranks construction listings first", () => {
    const r = searchOpportunities({
      query: "I'm a carpenter near Asheville with a free week next month. How can I help with Hurricane Helene recovery?",
    });
    expect(r.total).toBeGreaterThan(0);
    expect(r.results[0].tags).toContain("construction");
    expect(r.results.every((x) => x.disaster === "Hurricane Helene")).toBe(true);
  });

  it("remote_only includes ri-001 and the ri-018 alerts signup", () => {
    const r = searchOpportunities({ remoteOnly: true });
    expect(ids(r)).toContain("ri-001");
    expect(ids(r)).toContain("ri-018");
    expect(r.results.every((x) => x.remoteFriendly)).toBe(true);
  });

  it('ways_to_help ["donate_money"] returns exactly the 4 donation listings', () => {
    const r = searchOpportunities({ waysToHelp: ["donate_money"] });
    expect(r.total).toBe(4);
    expect(ids(r).sort()).toEqual(["ri-002", "ri-004", "ri-017", "ri-020"]);
  });

  it("donate money in San Angelo ranks the Concho Valley fund first", () => {
    const r = searchOpportunities({ query: "I'd like to donate money to flood recovery in San Angelo, Texas." });
    expect(r.results[0].id).toBe("ri-020");
    expect(r.results.every((x) => x.state === "TX")).toBe(true);
  });

  it('"lawyer in Queens" returns 0 local matches plus an honest suggestion', () => {
    for (const input of [{ query: "lawyer in Queens" }, { query: "lawyer", location: "Queens, NY" }]) {
      const r = searchOpportunities(input);
      expect(r.total).toBe(0);
      expect(r.results).toHaveLength(0);
      expect(r.suggestion).toMatch(/no published listings near/i);
      expect(r.suggestion).toMatch(/not local/i);
      // alternatives are remote-friendly, never presented as results
      expect(r.alternatives?.length).toBeGreaterThan(0);
      expect(r.alternatives!.every((x) => x.remoteFriendly)).toBe(true);
    }
  });

  it("donate_supplies is honestly empty", () => {
    const r = searchOpportunities({ waysToHelp: ["donate_supplies"] });
    expect(r.total).toBe(0);
    expect(r.suggestion).toMatch(/No verified supply requests right now/);
  });

  it("town aliases map to counties (Burnsville → Yancey, Spruce Pine → Mitchell, Pensacola → Escambia)", () => {
    expect(ids(searchOpportunities({ location: "Burnsville" }))).toEqual(
      expect.arrayContaining(["ri-010", "ri-011", "ri-006"]),
    );
    expect(ids(searchOpportunities({ location: "Spruce Pine" }))[0]).toBe("ri-015");
    expect(ids(searchOpportunities({ location: "Pensacola, FL" }))).toEqual(expect.arrayContaining(["ri-001", "ri-004"]));
    expect(searchOpportunities({ location: "North Carolina" }).total).toBe(13);
    expect(searchOpportunities({ location: "NC" }).total).toBe(13);
  });

  it("every result has an absolute url and activeStatus, and limit is capped", () => {
    const r = searchOpportunities({ limit: 999 }, { ref: "mcp" });
    expect(r.total).toBe(20);
    expect(r.results.length).toBeLessThanOrEqual(20);
    for (const x of r.results) {
      expect(x.url).toMatch(/^https?:\/\/[^/]+\/opportunities\/ri-\d{3}\?ref=mcp$/);
      expect(x.activeStatus).toBeTruthy();
    }
    expect(searchOpportunities({}).results).toHaveLength(10);
  });
});
