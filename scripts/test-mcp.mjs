#!/usr/bin/env node
// End-to-end MCP checks using the official MCP client SDK (Streamable HTTP).
// Usage: node scripts/test-mcp.mjs [http://localhost:3000/api/mcp]
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const url = process.argv[2] ?? process.env.MCP_URL ?? "http://localhost:3000/api/mcp";
let failures = 0;
let passes = 0;

function check(name, cond, detail = "") {
  if (cond) {
    passes++;
    console.log(`  ✓ ${name}`);
  } else {
    failures++;
    console.log(`  ✗ ${name}${detail ? `\n      ${detail}` : ""}`);
  }
}

const data = (res) => res.structuredContent ?? JSON.parse(res.content?.[0]?.text ?? "{}");
const absolute = (u) => typeof u === "string" && /^https?:\/\/[^/]+\/opportunities\/ri-\d{3}\?ref=mcp$/.test(u);

console.log(`Relief Index MCP test → ${url}\n`);
const client = new Client({ name: "relief-index-test", version: "1.0.0" });
await client.connect(new StreamableHTTPClientTransport(new URL(url)));

const call = (name, args = {}) => client.callTool({ name, arguments: args });

// ---- tools/list
console.log("tools/list");
const { tools } = await client.listTools();
const names = tools.map((t) => t.name).sort();
console.log(`  tools: ${names.join(", ")}`);
for (const n of ["search_opportunities", "get_opportunity", "list_coverage", "search", "fetch"]) {
  check(`has ${n}`, names.includes(n));
}
check(
  "all tools are readOnlyHint:true, openWorldHint:false",
  tools.every((t) => t.annotations?.readOnlyHint === true && t.annotations?.openWorldHint === false),
);
check(
  "search_opportunities description mentions 211/FEMA and NOT confirmed",
  /211/.test(tools.find((t) => t.name === "search_opportunities")?.description ?? "") &&
    /NOT confirmed/.test(tools.find((t) => t.name === "search_opportunities")?.description ?? ""),
);
const instructions = client.getInstructions?.();
check("server instructions present", typeof instructions === "string" && instructions.includes("Never invent"));

// ---- search_opportunities
console.log("\nsearch_opportunities");
let r = data(await call("search_opportunities", { query: "construction", location: "Asheville" }));
console.log(`  Asheville + construction → ${r.total}: ${r.results.map((x) => `${x.id} ${x.organization}`).join(" | ")}`);
check("includes CORE, Fuller Center, Hearts With Hands", ["CORE", "Fuller Center", "Hearts With Hands"].every((o) => r.results.some((x) => x.organization.includes(o))));
check("every result has absolute ?ref=mcp url + activeStatus", r.results.every((x) => absolute(x.url) && x.activeStatus === "not_confirmed"));
check("caveat present", typeof r.caveat === "string" && r.caveat.includes("Do not self-deploy"));

r = data(await call("search_opportunities", { query: "I'm a carpenter near Asheville with a free week next month. How can I help with Hurricane Helene recovery?" }));
console.log(`  natural-language carpenter prompt → ${r.total}, top: ${r.results.slice(0, 3).map((x) => x.id).join(", ")}`);
check("natural-language carpenter prompt → construction-tagged Helene only", r.total > 0 && !r.results.some((x) => ["ri-008", "ri-014", "ri-017", "ri-019"].includes(x.id)));

r = data(await call("search_opportunities", { remote_only: true }));
console.log(`  remote_only → ${r.results.map((x) => x.id).join(", ")}`);
check("remote_only includes ri-001 and ri-018", ["ri-001", "ri-018"].every((id) => r.results.some((x) => x.id === id)));

r = data(await call("search_opportunities", { ways_to_help: ["donate_money"] }));
check("donate_money → exactly 4 (ri-002, ri-004, ri-017, ri-020)", r.total === 4 && r.results.map((x) => x.id).sort().join() === "ri-002,ri-004,ri-017,ri-020", JSON.stringify(r.results.map((x) => x.id)));

r = data(await call("search_opportunities", { query: "lawyer", location: "Queens, NY" }));
console.log(`  lawyer in Queens → total ${r.total}; suggestion: ${r.suggestion}`);
check("Queens → 0 results, suggestion, labelled non-local alternatives", r.total === 0 && r.results.length === 0 && /not local/i.test(r.suggestion ?? "") && r.alternatives?.length > 0);

r = data(await call("search_opportunities", { ways_to_help: ["donate_supplies"] }));
check("donate_supplies → honest empty state", r.total === 0 && /No verified supply requests/.test(r.suggestion ?? ""));

r = data(await call("search_opportunities", { query: "underwater basket weaving" }));
check("no-match query → 0 results + broaden suggestion (no padding)", r.total === 0 && /broader|fewer/i.test(r.suggestion ?? ""));

// ---- P1 review fixes
r = data(await call("search_opportunities", { query: "I can only help remotely. Are there disaster relief volunteer roles I can do from home?" }));
console.log(`  remote demo prompt → ${r.total}: ${r.results.map((x) => x.id).join(", ")}`);
check("P1 remote prompt → only remote-friendly, ri-001 first", r.total > 0 && r.results.every((x) => x.remoteFriendly) && r.results[0].id === "ri-001" && r.interpreted.remoteOnly === true);
r = data(await call("search_opportunities", { query: "carpenter helene" }));
check("P1 'carpenter helene' → all Hurricane Helene", r.total > 0 && r.results.every((x) => x.disaster === "Hurricane Helene"));
r = data(await call("search_opportunities", { query: "I lost my house in Helene and need food and shelter" }));
check("P1 survivor → audience survivor, 0 results, referral, no alternatives", r.audience === "survivor" && r.total === 0 && !r.alternatives && /call or text 211/.test(r.suggestion ?? ""));
r = data(await call("search", { query: "I lost my house in Helene and need food and shelter" }));
check("P1 survivor via ChatGPT search → empty results + referral", r.results.length === 0 && r.audience === "survivor" && /211/.test(r.message ?? ""));

// ---- P2 review fixes
r = data(await call("search_opportunities", { location: "Boone", ways_to_help: ["volunteer_onsite"], limit: 20 }));
check("P2 Boone: ri-005 locationMatch county, others region", r.results.find((x) => x.id === "ri-005")?.locationMatch === "county" && r.results.filter((x) => x.id !== "ri-005").every((x) => x.locationMatch === "region"));
r = data(await call("search_opportunities", { query: "lawyer in queens" }));
check("P2 lowercase 'lawyer in queens' → location miss + alternatives", r.total === 0 && /near "queens"/i.test(r.suggestion ?? "") && r.alternatives?.length > 0);
r = data(await call("search_opportunities", { query: "volunteer in Brooklyn, NY" }));
check("P2 'Brooklyn, NY' kept whole", (r.suggestion ?? "").includes('near "Brooklyn, NY"'));
r = data(await call("search_opportunities", { query: "nurse", location: "Florida" }));
check("P2 nurse + Florida → 0 results, 4 labelled alternatives", r.total === 0 && r.alternatives?.length === 4 && /nurses specifically/.test(r.suggestion ?? ""));
r = data(await call("search_opportunities", { query: "I want to send clothes and water to Asheville" }));
check("P2 supply intent → supply empty state + money alternatives", r.total === 0 && /No verified supply requests/.test(r.suggestion ?? "") && r.alternatives?.every((x) => x.waysToHelp.includes("donate_money")));
r = data(await call("search_opportunities", { query: "my 15 year old wants to volunteer in San Angelo" }));
check("P2 minor → ri-019 carries 'Requires adults 18+' warning", r.results.find((x) => x.id === "ri-019")?.warnings?.[0] === "Requires adults 18+");
check("P2 instructions/tool text mention locationMatch", (client.getInstructions?.() ?? "").includes("locationMatch"));

// ---- P3 review fixes
r = data(await call("search_opportunities", { query: "construction" }));
check("P3 results carry daysSinceReview; ri-010 no longer tagged construction", r.results.every((x) => Number.isInteger(x.daysSinceReview) && x.daysSinceReview >= 0) && !r.results.some((x) => x.id === "ri-010"));
r = data(await call("get_opportunity", { id: "ri-006" }));
check("P3 get_opportunity has evidenceCaseId, publishedClaim, daysSinceReview", r.opportunity?.evidenceCaseId === "E2-007" && /\$77/.test(r.opportunity?.publishedClaim ?? "") && Number.isInteger(r.opportunity?.daysSinceReview));
r = data(await call("fetch", { id: "ri-006" }));
check("P3 fetch text + metadata include the claim and case id", r.text.includes("case E2-007") && r.metadata?.evidenceCaseId === "E2-007" && Boolean(r.metadata?.publishedClaim));

const bad = await call("search_opportunities", { ways_to_help: ["teleport"] }).catch((e) => ({ thrown: e }));
check("invalid enum is rejected", Boolean(bad.thrown) || bad.isError === true);

// ---- get_opportunity
console.log("\nget_opportunity");
r = data(await call("get_opportunity", { id: "ri-006" }));
check("ri-006 returns Rice and Beans with $77/day requirement", r.opportunity?.organization === "Rice and Beans Ministries" && r.opportunity.requirements.some((q) => q.includes("$77")));
check("ri-006 url absolute + caveat", absolute(r.opportunity?.url) && Boolean(r.caveat));
let raw = await call("get_opportunity", { id: "ri-999" });
check("bad id → isError with helpful message", raw.isError === true && /No Relief Index listing/.test(data(raw).error ?? ""));

// ---- list_coverage
console.log("\nlist_coverage");
r = data(await call("list_coverage"));
console.log(`  ${r.totalListings} listings; states ${r.states.map((s) => `${s.code}:${s.count}`).join(" ")}; disasters ${r.disasters.map((d) => `${d.name}:${d.count}`).join(" | ")}`);
check("coverage totals 20 across NC/FL/TX", r.totalListings === 20 && r.states.map((s) => s.code).sort().join() === "FL,NC,TX");
check("coverage includes counties and caveat", r.counties.length > 0 && Boolean(r.caveat));

// ---- search / fetch (ChatGPT)
console.log("\nsearch / fetch");
r = data(await call("search", { query: "warehouse" }));
console.log(`  search "warehouse" → ${r.results.map((x) => x.id).join(", ")}`);
check("search returns {results:[{id,title,url}]}", Array.isArray(r.results) && r.results.length > 0 && r.results.every((x) => x.id && x.title && absolute(x.url)));
r = data(await call("search", { query: "zzzz-nothing" }));
check("search with no match → empty results array", Array.isArray(r.results) && r.results.length === 0);
r = data(await call("fetch", { id: "ri-016" }));
check("fetch returns id/title/text/url/metadata", r.id === "ri-016" && r.title && absolute(r.url) && r.metadata?.sourceUrl);
check("fetch text includes requirement + caveat", r.text.includes("two weeks") && r.text.includes("Do not self-deploy"));
raw = await call("fetch", { id: "nope" });
check("fetch bad id → isError", raw.isError === true);

await client.close();
console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
