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

// ---------------------------------------------------------------------------
// Review fixes: P1
// ---------------------------------------------------------------------------
describe("P1: natural-language precision", () => {
  const REMOTE = "I can only help remotely. Are there disaster relief volunteer roles I can do from home?";
  const CARPENTER =
    "I'm a carpenter near Asheville with a free week next month. How can I help with Hurricane Helene recovery?";

  it("P1.1 remote prompt returns only remote-friendly listings, ri-001 first, remoteOnly reported", () => {
    const r = searchOpportunities({ query: REMOTE });
    expect(r.total).toBeGreaterThan(0);
    expect(r.results.every((x) => x.remoteFriendly)).toBe(true);
    expect(r.results[0].id).toBe("ri-001");
    expect(r.interpreted.remoteOnly).toBe(true);
  });

  it("P1.1 remote intent phrases (online, virtual, can't travel) set the remote filter", () => {
    for (const q of ["online volunteering", "virtual help", "I can't travel but want to help"]) {
      const r = searchOpportunities({ query: q });
      expect(r.interpreted.remoteOnly).toBe(true);
      expect(r.results.every((x) => x.remoteFriendly)).toBe(true);
    }
  });

  it("P1.1 carpenter prompt returns only construction-tagged Helene listings, Buncombe first", () => {
    const r = searchOpportunities({ query: CARPENTER });
    expect(r.total).toBeGreaterThan(0);
    const got = ids(r);
    for (const bad of ["ri-008", "ri-014", "ri-017"]) expect(got).not.toContain(bad);
    expect(r.results.every((x) => x.disaster === "Hurricane Helene")).toBe(true);
    expect(r.results.every((x) => x.tags.some((t) => ["construction", "rebuild", "skilled trades"].includes(t)))).toBe(true);
    // Buncombe-county matches rank ahead of region-only matches
    const firstNonBuncombe = r.results.findIndex((x) => !x.counties.includes("Buncombe"));
    const lastBuncombe = r.results.map((x) => x.counties.includes("Buncombe")).lastIndexOf(true);
    expect(lastBuncombe).toBeLessThan(firstNonBuncombe === -1 ? Infinity : firstNonBuncombe);
  });

  it("P1.1 a query with only weak words (volunteer) does not filter on keywords", () => {
    const r = searchOpportunities({ query: "volunteer", limit: 20 });
    expect(r.total).toBe(20); // weak-only → no keyword filter
    // …but volunteer listings rank ahead of donations
    expect(r.results.slice(0, 16).every((x) => x.waysToHelp.some((w) => w.startsWith("volunteer")))).toBe(true);
  });

  it("P1.2 a disaster named in the query is a hard filter", () => {
    const r = searchOpportunities({ query: "carpenter helene" });
    expect(r.total).toBeGreaterThan(0);
    expect(ids(r)).not.toContain("ri-019");
    expect(r.results.every((x) => x.disaster === "Hurricane Helene")).toBe(true);
    expect(r.interpreted.disaster).toBe("Hurricane Helene");
    expect(searchOpportunities({ query: "flood rebuild" }).results.every((x) => x.state === "TX")).toBe(true);
  });

  it("P1.3 survivor phrasing returns a referral, never helper listings", () => {
    const r = searchOpportunities({ query: "I lost my house in Helene and need food and shelter" });
    expect(r.audience).toBe("survivor");
    expect(r.total).toBe(0);
    expect(r.results).toHaveLength(0);
    expect(r.alternatives).toBeUndefined();
    expect(r.suggestion).toBe(
      "Relief Index lists ways to help others, not assistance for survivors. If you need help: call or text 211, apply at DisasterAssistance.gov (FEMA, 1-800-621-3362), or call 911 in an emergency.",
    );
    for (const q of ["Where can I get FEMA assistance?", "I was affected by the flood in San Angelo", "I need help, my house was flooded"]) {
      expect(searchOpportunities({ query: q }).audience).toBe("survivor");
    }
  });

  it("P1.3 helper phrasing about survivors' needs is not treated as a survivor", () => {
    for (const q of ["How can I help people who lost their homes?", "survivors need food, how can I donate", "I need help finding a volunteer role"]) {
      expect(searchOpportunities({ query: q }).audience).toBeUndefined();
    }
  });

  it("P1.3 disaster names and months are not treated as unknown places", () => {
    expect(searchOpportunities({ query: "donate in Helene" }).suggestion ?? "").not.toMatch(/near "Helene"/);
    expect(searchOpportunities({ query: "volunteer in December" }).suggestion ?? "").not.toMatch(/near "December"/);
  });
});

// ---------------------------------------------------------------------------
// Review fixes: P2
// ---------------------------------------------------------------------------
describe("P2: honesty and clarity", () => {
  it("P2.4 Boone + onsite: ri-005 is a county match, the rest are region matches", () => {
    const r = searchOpportunities({ location: "Boone", waysToHelp: ["volunteer_onsite"], limit: 20 });
    const ri005 = r.results.find((x) => x.id === "ri-005");
    expect(ri005?.locationMatch).toBe("county");
    expect(r.results[0].id).toBe("ri-005");
    expect(r.results.filter((x) => x.id !== "ri-005").every((x) => x.locationMatch === "region")).toBe(true);
    expect(r.interpreted.locationLevel).toBe("local");
  });

  it("P2.4 locationMatch is town / state / null where appropriate", () => {
    expect(searchOpportunities({ location: "Spruce Pine" }).results[0].locationMatch).toBe("town");
    expect(searchOpportunities({ location: "TX" }).results.every((x) => x.locationMatch === "state")).toBe(true);
    expect(searchOpportunities({}).results.every((x) => x.locationMatch === null)).toBe(true);
  });

  it('P2.5 lowercase "lawyer in queens" is a location miss with alternatives', () => {
    const r = searchOpportunities({ query: "lawyer in queens" });
    expect(r.total).toBe(0);
    expect(r.suggestion).toMatch(/no published listings near "queens"/i);
    expect(r.alternatives?.length).toBeGreaterThan(0);
  });

  it('P2.5 "volunteer in Brooklyn, NY" keeps the whole place in the suggestion', () => {
    const r = searchOpportunities({ query: "volunteer in Brooklyn, NY" });
    expect(r.total).toBe(0);
    expect(r.interpreted.location).toBe("Brooklyn, NY");
    expect(r.suggestion).toContain('near "Brooklyn, NY"');
  });

  it("P2.5 'in person' / 'in construction' are not places", () => {
    expect(searchOpportunities({ query: "help in person" }).interpreted.location).toBeUndefined();
    expect(searchOpportunities({ query: "interested in construction" }).total).toBeGreaterThan(0);
  });

  it("P2.6 an unmatched skill in a covered location returns labelled alternatives from that location", () => {
    const r = searchOpportunities({ query: "nurse", location: "Florida" });
    expect(r.total).toBe(0);
    expect(r.results).toHaveLength(0);
    expect(r.suggestion).toMatch(/No listing asks for nurses specifically; these are other ways to help in Florida/);
    expect(r.alternatives?.map((x) => x.id).sort()).toEqual(["ri-001", "ri-002", "ri-003", "ri-004"]);
  });

  it("P2.6 an unmatched skill with no location returns remote-friendly alternatives", () => {
    const r = searchOpportunities({ query: "lawyer" });
    expect(r.total).toBe(0);
    expect(r.suggestion).toMatch(/No listing asks for lawyers specifically/);
    expect(r.alternatives?.length).toBeGreaterThan(0);
    expect(r.alternatives!.every((x) => x.remoteFriendly)).toBe(true);
  });

  it("P2.7 plain-language supply giving hits the supply empty state with money alternatives in the area", () => {
    const r = searchOpportunities({ query: "I want to send clothes and water to Asheville" });
    expect(r.total).toBe(0);
    expect(r.interpreted.supplyIntent).toBe(true);
    expect(r.suggestion).toMatch(/No verified supply requests right now\. Organizations often prefer cash; confirm before shipping anything\./);
    expect(r.suggestion).toMatch(/Cash donations are often more useful than unsolicited goods\./);
    expect(r.alternatives?.map((x) => x.id)).toEqual(["ri-017"]);
    expect(r.alternatives!.every((x) => x.waysToHelp.includes("donate_money"))).toBe(true);
  });

  it("P2.7 volunteering to sort donated goods is not supply intent", () => {
    const r = searchOpportunities({ query: "sort donated goods in a warehouse" });
    expect(r.interpreted.supplyIntent).toBe(false);
    expect(ids(r)).toContain("ri-008");
  });

  it("P2.8 a minor mentioned → 18+ listings flagged, not dropped", () => {
    const r = searchOpportunities({ query: "my 15 year old wants to volunteer in San Angelo" });
    expect(r.interpreted.minorMentioned).toBe(true);
    const ri019 = r.results.find((x) => x.id === "ri-019");
    expect(ri019).toBeDefined();
    expect(ri019!.warnings).toEqual(["Requires adults 18+"]);
    expect(r.results.filter((x) => x.id !== "ri-019").every((x) => !x.warnings)).toBe(true);
    expect(searchOpportunities({ query: "teen volunteer San Angelo" }).results.find((x) => x.id === "ri-019")?.warnings).toEqual(["Requires adults 18+"]);
    expect(searchOpportunities({ query: "volunteer San Angelo" }).results.find((x) => x.id === "ri-019")?.warnings).toBeUndefined();
  });
});
