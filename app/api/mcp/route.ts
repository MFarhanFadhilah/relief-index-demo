import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { getAllOpportunities, getCoverage, getOpportunity, sourceDomain } from "@/lib/opportunities";
import { searchOpportunities, MAX_LIMIT, type SearchHit } from "@/lib/search";
import { STALE_REVIEW_NOTE, daysSinceReview, isStale } from "@/lib/review-age";
import { CAVEAT, CASH_NOTE, NO_SELF_DEPLOY, getSiteUrl, opportunityUrl } from "@/lib/site";
import { DISASTERS, STATUS_LABELS, WAYS_TO_HELP, WAY_LABELS, type Opportunity } from "@/lib/types";

const REF = "mcp";
const READ_ONLY = { readOnlyHint: true, openWorldHint: false } as const;

const INSTRUCTIONS = `Relief Index is a curated, source-linked index of published disaster-relief ways to help (volunteer onsite or remotely, donate money, offer skills). V0 covers Hurricane Helene (western North Carolina), Hurricane Isaias (Florida Panhandle) and the Texas floods (San Angelo).
How to present results:
- Show each listing as a short card: title, organization, area, way to help, key requirements, and the Relief Index link (the "url" field) — the user continues there.
- Always keep the caveat: listings are published claims, availability is NOT confirmed. Tell the user to confirm with the organization's original notice before traveling, donating or volunteering. Never encourage self-deployment.
- Each result has "locationMatch": "town" or "county" means it is in the place the user named; "region" means it is elsewhere in the same region (e.g. elsewhere in western NC, possibly an hour or more away) — say so explicitly; "state" means only the state matched.
- If a result has "warnings" (e.g. "Requires adults 18+"), show the warning next to that result.
- Never invent, pad or merge listings. If results are empty, say so honestly and relay the "suggestion". "alternatives" are remote-friendly options that are not local — label them that way.
- This index is for helpers. If the user is a survivor seeking aid, do not use these tools; direct them to 211 (call or text 211), FEMA (disasterassistance.gov, 1-800-621-3362) or local emergency services (911 in an emergency).`;

/**
 * Journey B usage log (Experiment 3): one line per tool call, no PII.
 * Free text is reduced to its length; locations to whether one was given/recognised.
 */
function logTool(tool: string, args_summary: Record<string, unknown>, total: number | null) {
  console.log(JSON.stringify({ type: "relief_index_mcp", tool, args_summary, total, at: new Date().toISOString() }));
}

/** Public shape of a listing in tool output. */
function toResult(o: Opportunity & Partial<Pick<SearchHit, "locationMatch" | "warnings">>) {
  return {
    id: o.id,
    title: o.title,
    organization: o.organization,
    disaster: o.disaster,
    area: o.area,
    waysToHelp: o.waysToHelp,
    remoteFriendly: o.remoteFriendly,
    summary: o.summary,
    requirements: o.requirements,
    activeStatus: o.activeStatus,
    sourceUrl: o.sourceUrl,
    viaAggregator: o.viaAggregator,
    sourceLastReviewed: o.sourceLastReviewed,
    daysSinceReview: daysSinceReview(o.sourceLastReviewed),
    ...(isStale(o.sourceLastReviewed) ? { reviewNote: STALE_REVIEW_NOTE } : {}),
    url: opportunityUrl(o.id, REF),
    locationMatch: o.locationMatch ?? null,
    ...(o.warnings?.length ? { warnings: o.warnings } : {}),
  };
}

function reply<T extends Record<string, unknown>>(data: T, isError = false) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
    structuredContent: data,
    ...(isError ? { isError: true } : {}),
  };
}

function notFound(id: string) {
  return reply(
    {
      error: `No Relief Index listing with id "${id}". IDs look like "ri-001" … "ri-${String(getAllOpportunities().length).padStart(3, "0")}". Use search_opportunities to find valid IDs.`,
      caveat: CAVEAT,
    },
    true,
  );
}

function plainText(o: Opportunity): string {
  const lines = [
    o.title,
    `Organization: ${o.organization}`,
    `Disaster: ${o.disaster}`,
    `Area: ${o.area}`,
    `Ways to help: ${o.waysToHelp.map((w) => WAY_LABELS[w]).join(", ")}${o.remoteFriendly ? " (remote-friendly)" : ""}`,
    "",
    o.summary,
    "",
    "What to know before helping:",
    ...(o.requirements.length
      ? o.requirements.map((r) => `- ${r}`)
      : ["- No specific requirements were published. Check the original notice for age limits, registration and costs."]),
    `- ${NO_SELF_DEPLOY}`,
    ...(o.waysToHelp.includes("donate_money") ? [`- ${CASH_NOTE}`] : []),
    "",
    `Active status: ${STATUS_LABELS[o.activeStatus]}`,
    `Source: ${o.sourceUrl}${o.viaAggregator ? ` (via ${o.viaAggregator})` : ""}`,
    `Source last reviewed: ${o.sourceLastReviewed} (${daysSinceReview(o.sourceLastReviewed)} days ago)${isStale(o.sourceLastReviewed) ? ` — ${STALE_REVIEW_NOTE}` : ""}`,
    `Published claim approved by our verifier (case ${o.evidenceCaseId}): "${o.publishedClaim}"`,
    `Verification: ${o.verification}`,
    `Relief Index page: ${opportunityUrl(o.id, REF)}`,
    "",
    CAVEAT,
  ];
  return lines.join("\n");
}

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "search_opportunities",
      {
        title: "Search Relief Index opportunities",
        description:
          "Find published, source-linked disaster-relief ways to help (volunteer onsite/remote, donate money, offer skills) from the Relief Index. Use when a user wants to help after a disaster. Not for survivors seeking aid — direct them to 211 or FEMA. Results are published claims; availability is NOT confirmed. Always show the user the Relief Index link (url) and tell them to confirm with the organization before acting. Coverage (V0): Hurricane Helene (western NC), Hurricane Isaias (Florida Panhandle), Texas floods (San Angelo). If 'results' is empty, say so honestly and relay 'suggestion'; 'alternatives' are remote-friendly options that are NOT local.",
        inputSchema: z.object({
          query: z
            .string()
            .max(500)
            .optional()
            .describe("Free text: skills, interests or the user's request, e.g. 'contractor', 'phone calls', 'warehouse'."),
          location: z
            .string()
            .max(120)
            .optional()
            .describe("Where the user is or wants to help: town, county or state, e.g. 'Asheville', 'Yancey County', 'TX'."),
          ways_to_help: z
            .array(z.enum(WAYS_TO_HELP as [string, ...string[]]))
            .optional()
            .describe("Filter by ways to help (matches any): volunteer_onsite, volunteer_remote, donate_money, donate_supplies, offer_skills."),
          disaster: z
            .string()
            .optional()
            .describe(`Filter by disaster: ${DISASTERS.join(" | ")} (short names like 'Helene' work).`),
          remote_only: z.boolean().optional().describe("Only listings the user can act on without traveling."),
          limit: z.number().int().min(1).max(MAX_LIMIT).optional().describe(`Max results (default 10, max ${MAX_LIMIT}).`),
        }),
        annotations: READ_ONLY,
      },
      async ({ query, location, ways_to_help, disaster, remote_only, limit }) => {
        const r = searchOpportunities(
          {
            query,
            location,
            waysToHelp: ways_to_help as Opportunity["waysToHelp"] | undefined,
            disaster,
            remoteOnly: remote_only,
            limit,
          },
          { ref: REF },
        );
        logTool(
          "search_opportunities",
          {
            query_length: query?.length ?? 0,
            location_given: Boolean(location?.trim()),
            location_level: r.interpreted.locationLevel,
            ways_to_help: ways_to_help ?? [],
            disaster: r.interpreted.disaster ?? null,
            remote_only: r.interpreted.remoteOnly,
            supply_intent: r.interpreted.supplyIntent,
            minor_mentioned: r.interpreted.minorMentioned,
            audience: r.audience ?? "helper",
            limit: limit ?? null,
          },
          r.total,
        );
        return reply({
          results: r.results.map(toResult),
          total: r.total,
          ...(r.audience ? { audience: r.audience } : {}),
          ...(r.suggestion ? { suggestion: r.suggestion } : {}),
          ...(r.alternatives ? { alternatives: r.alternatives.map(toResult) } : {}),
          interpreted: r.interpreted,
          browse_all: `${getSiteUrl()}/?ref=${REF}`,
          caveat: CAVEAT,
        });
      },
    );

    server.registerTool(
      "get_opportunity",
      {
        title: "Get a Relief Index listing",
        description:
          "Get the full record for one Relief Index listing by id (e.g. 'ri-006'): requirements, source, verification and the Relief Index page url. Availability is NOT confirmed; tell the user to check the original notice before acting.",
        inputSchema: z.object({ id: z.string().min(1).max(32).describe("Listing id, e.g. 'ri-006'.") }),
        annotations: READ_ONLY,
      },
      async ({ id }) => {
        const o = getOpportunity(id);
        logTool("get_opportunity", { id: o ? o.id : "unknown" }, o ? 1 : 0);
        if (!o) return notFound(id);
        return reply({
          opportunity: {
            ...o,
            daysSinceReview: daysSinceReview(o.sourceLastReviewed),
            ...(isStale(o.sourceLastReviewed) ? { reviewNote: STALE_REVIEW_NOTE } : {}),
            url: opportunityUrl(o.id, REF),
          },
          safety: [NO_SELF_DEPLOY, ...(o.waysToHelp.includes("donate_money") ? [CASH_NOTE] : [])],
          caveat: CAVEAT,
        });
      },
    );

    server.registerTool(
      "list_coverage",
      {
        title: "Relief Index coverage",
        description:
          "List the disasters, states, counties and places Relief Index has published listings for, with counts. Use to answer 'where do you have data?' or before telling a user there is nothing local.",
        inputSchema: z.object({}),
        annotations: READ_ONLY,
      },
      async () => {
        const coverage = getCoverage();
        logTool("list_coverage", {}, coverage.totalListings);
        return reply({ ...coverage, site: getSiteUrl(), caveat: CAVEAT });
      },
    );

    // ChatGPT deep research / company knowledge compatibility.
    server.registerTool(
      "search",
      {
        title: "Search (Relief Index)",
        description:
          "Search Relief Index published disaster-relief ways to help. Returns ids, titles and Relief Index urls; call fetch for full details. Not for survivors seeking aid (refer them to 211 / FEMA).",
        inputSchema: z.object({ query: z.string().max(500).describe("Search text, e.g. 'Asheville construction'.") }),
        annotations: READ_ONLY,
      },
      async ({ query }) => {
        const r = searchOpportunities({ query, limit: MAX_LIMIT }, { ref: REF });
        logTool("search", { query_length: query.length, audience: r.audience ?? "helper" }, r.total);
        return reply({
          results: r.results.map((o) => ({ id: o.id, title: `${o.title} — ${o.organization}`, url: o.url })),
          ...(r.audience ? { audience: r.audience, message: r.suggestion } : {}),
        });
      },
    );

    server.registerTool(
      "fetch",
      {
        title: "Fetch (Relief Index)",
        description:
          "Fetch the full text of one Relief Index listing by id, including requirements, source and the not-confirmed caveat.",
        inputSchema: z.object({ id: z.string().min(1).max(32).describe("Listing id from search, e.g. 'ri-006'.") }),
        annotations: READ_ONLY,
      },
      async ({ id }) => {
        const o = getOpportunity(id);
        logTool("fetch", { id: o ? o.id : "unknown" }, o ? 1 : 0);
        if (!o) return notFound(id);
        return reply({
          id: o.id,
          title: `${o.title} — ${o.organization}`,
          text: plainText(o),
          url: opportunityUrl(o.id, REF),
          metadata: {
            organization: o.organization,
            disaster: o.disaster,
            area: o.area,
            waysToHelp: o.waysToHelp.join(","),
            activeStatus: o.activeStatus,
            sourceUrl: o.sourceUrl,
            sourceDomain: sourceDomain(o.sourceUrl),
            sourceLastReviewed: o.sourceLastReviewed,
            daysSinceReview: daysSinceReview(o.sourceLastReviewed),
            evidenceCaseId: o.evidenceCaseId,
            publishedClaim: o.publishedClaim,
            caveat: CAVEAT,
          },
        });
      },
    );
  },
  {
    serverInfo: { name: "relief-index", version: "0.1.0" },
    instructions: INSTRUCTIONS,
  },
);

export { handler as GET, handler as POST, handler as DELETE };
