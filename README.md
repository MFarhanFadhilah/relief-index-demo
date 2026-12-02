# Relief Index (V0 prototype)

**Team 211 (Hans, Borzoo, Brett) · Cornell Tech Product Studio (TECH 5900)**
HMW: *How might we reduce the cost of being poor?* Narrowed to disaster relief, for people who want to donate or volunteer.

Relief Index is a public-data-first, source-linked index of ways to help after a disaster: volunteer onsite, volunteer remotely, donate money, donate supplies or offer professional skills. Every listing links to the organization's original notice. Nothing is invented, and no trust score is shown. Availability is labelled **Not confirmed active** until someone checks it.

One Next.js app serves two entry points to **one dataset** (`data/opportunities.json`):

| Journey | Entry point | What happens |
|---|---|---|
| A: website | `/` | Search by location and way to help → open a listing → check requirements, source and status → **Open original notice ↗** |
| B: AI assistant | `/api/mcp` (remote MCP server) | Claude or ChatGPT calls `search_opportunities` → each result links to `/opportunities/<id>?ref=mcp` → the user continues as in Journey A, and the page shows an "Opened from your AI assistant" banner |

## Data

`data/opportunities.json` holds **exactly the 20 claims** that our blind AI verifier (Experiment 2) approved as supported by their cited sources on 2026-11-11. Every record has `activeStatus: "not_confirmed"` and `sourceLastReviewed: "2026-11-11"`. It is generated from `scripts/build-data.mjs`, the single place to edit seed data: run `node scripts/build-data.mjs` after editing it.

No seed record supports `donate_supplies`, so that filter honestly shows: *"No verified supply requests right now. Organizations often prefer cash; confirm before shipping anything."*

## Project layout

```
app/
  page.tsx                     Home: hero, search, filters, results (server-rendered, works without JS)
  opportunities/[id]/page.tsx  Listing detail + "Verify before you act" panel, ?ref=mcp banner
  ai/page.tsx                  How to connect Claude / ChatGPT
  api/mcp/route.ts             MCP server (mcp-handler 2.x, stateless Streamable HTTP)
  api/log/route.ts             Experiment 3 click logging → console.log (Vercel logs)
components/                    Header, Footer, cards, badges, buttons
data/opportunities.json        The dataset (generated)
lib/
  types.ts                     Opportunity type + labels
  opportunities.ts             Typed accessor + coverage stats
  search.ts                    Deterministic search shared by site + MCP (aliases, no LLM)
  site.ts                      SITE_URL resolution, caveat and safety copy
scripts/
  build-data.mjs               Generates the dataset
  test-mcp.mjs                 End-to-end MCP checks via the official MCP client SDK
tests/search.test.ts           Vitest unit tests for search
```

## Develop and test

```bash
npm install
npm run dev                      # http://localhost:3000
npm test                         # Vitest: lib/search.ts
npm run build                    # production build + type check
node scripts/test-mcp.mjs        # MCP checks against http://localhost:3000/api/mcp
node scripts/test-mcp.mjs https://<project>.vercel.app/api/mcp
npx @modelcontextprotocol/inspector@latest   # interactive: Streamable HTTP, http://localhost:3000/api/mcp
```

## MCP tools

All tools are read-only (`readOnlyHint: true, openWorldHint: false`). Every response includes the caveat, and every `url` is an absolute Relief Index link with `?ref=mcp`.

| Tool | Input | Returns |
|---|---|---|
| `search_opportunities` | `query`, `location`, `ways_to_help[]`, `disaster`, `remote_only`, `limit` (≤20) | `{ results, total, suggestion?, alternatives?, interpreted, caveat }` |
| `get_opportunity` | `id` | `{ opportunity, safety, caveat }` (`isError` for unknown ids) |
| `list_coverage` | none | disasters / states / counties / places with counts |
| `search` | `query` | `{ results: [{ id, title, url }] }` (ChatGPT deep research) |
| `fetch` | `id` | `{ id, title, text, url, metadata }` (ChatGPT deep research) |

When a location has no listings (for example "Queens, NY"), `results` is empty, `suggestion` says so plainly, and `alternatives` lists remote-friendly options that are explicitly labelled **not local**.

## Connect an AI assistant

MCP URL: `https://<project>.vercel.app/api/mcp`

**Claude (claude.ai / Desktop):** Customize → Connectors (Settings → Connectors on older UIs) → Add custom connector → name "Relief Index", paste the URL → Add. No OAuth is needed. On Team/Enterprise plans an Owner adds it first. The URL must use the default HTTPS port. Then enable it in a chat from the tools menu.

**Claude Code:**
```bash
claude mcp add --transport http relief-index https://<project>.vercel.app/api/mcp
```

**ChatGPT:** Settings → turn on Developer mode (under Apps/Connectors → Advanced, or Security and login, depending on version) → create a new app/connector → name "Relief Index", MCP server URL above, Authentication: none → check "I trust this application" → Create. In a new chat, add it from the tools menu. After any tool changes, click **Refresh** on the connector. Developer mode needs a paid plan (Plus/Pro/Business/Enterprise/Edu).

### Demo prompts

- "I'm a carpenter near Asheville with a free week next month. How can I help with Hurricane Helene recovery?"
- "I can only help remotely. Are there disaster relief volunteer roles I can do from home?"
- "I'd like to donate money to flood recovery in San Angelo, Texas."
- "I'm a lawyer in Queens — how can I help with disaster recovery?" (Should honestly say there's no local match and offer remote and donation options.)

## Deploy (Vercel)

```bash
npx vercel            # preview
npx vercel --prod     # production
npx vercel env add NEXT_PUBLIC_SITE_URL production   # e.g. https://<project>.vercel.app
npx vercel --prod     # redeploy so links use the env var
```

`SITE_URL` resolves in this order: `NEXT_PUBLIC_SITE_URL` → `https://$VERCEL_PROJECT_PRODUCTION_URL` → `http://localhost:3000`. `vercel.json` sets `maxDuration: 300` for the MCP function.

## Experiment 3 logging

`POST /api/log` with `{ event: "view" | "open_source", id, ref }` writes one JSON line (`type: "relief_index_event"`) to the function logs. Detail pages log `view` on load, and the "Open original notice" button logs `open_source`. To compare Journey A with Journey B, filter the Vercel logs by `relief_index_event` and group by `ref` (`mcp` vs `direct`).

---

*V0 prototype. Listings are drawn from public sources. Always confirm with the organization. Do not travel, ship supplies, or show up without confirming.*
