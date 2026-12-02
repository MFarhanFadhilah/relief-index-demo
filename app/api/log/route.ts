import { NextResponse } from "next/server";
import { getOpportunity } from "@/lib/opportunities";

const EVENTS = new Set(["view", "open_source", "search"]);

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max).replace(/[^\w ,.'-]/g, "") : "");
const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(10_000, Math.round(v))) : undefined);

/**
 * Experiment 3 logging. Vercel function logs are the store for V0.
 * Events: view / open_source { id }, search { location, way, disaster, remote, query_length, count }.
 * Each carries an anonymous per-tab `sid` and `ref` (mcp | direct). Raw query text is never logged.
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid json" }, { status: 400 });
  }
  const b = (body ?? {}) as Record<string, unknown>;
  const event = typeof b.event === "string" && EVENTS.has(b.event) ? b.event : null;
  const needsId = event === "view" || event === "open_source";
  if (!event || (needsId && (typeof b.id !== "string" || !getOpportunity(b.id)))) {
    return NextResponse.json(
      { ok: false, error: "expected { event: 'view'|'open_source', id, ref?, sid? } or { event: 'search', ... }" },
      { status: 400 },
    );
  }
  const sid = typeof b.sid === "string" && /^[\w-]{8,64}$/.test(b.sid) ? b.sid : "";
  const ref = str(b.ref, 32).replace(/[^\w-]/g, "") || "direct";
  const line: Record<string, unknown> = { type: "relief_index_event", event, sid, ref, at: new Date().toISOString() };
  if (needsId) line.id = b.id;
  if (event === "search") {
    Object.assign(line, {
      location: str(b.location, 60),
      way: str(b.way, 32),
      disaster: str(b.disaster, 32),
      remote: b.remote === true,
      query_length: int(b.query_length) ?? 0,
      count: int(b.count) ?? 0,
    });
  }
  console.log(JSON.stringify(line));
  return NextResponse.json({ ok: true });
}
