import { NextResponse } from "next/server";
import { getOpportunity } from "@/lib/opportunities";

const EVENTS = new Set(["view", "open_source"]);

/** Experiment 3 click logging. Vercel function logs are the store for V0. */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid json" }, { status: 400 });
  }
  const { event, id, ref } = (body ?? {}) as Record<string, unknown>;
  if (typeof event !== "string" || !EVENTS.has(event) || typeof id !== "string" || !getOpportunity(id)) {
    return NextResponse.json({ ok: false, error: "expected { event: 'view'|'open_source', id, ref? }" }, { status: 400 });
  }
  const safeRef = typeof ref === "string" ? ref.slice(0, 32).replace(/[^\w-]/g, "") : "";
  console.log(
    JSON.stringify({ type: "relief_index_event", event, id, ref: safeRef || "direct", at: new Date().toISOString() }),
  );
  return NextResponse.json({ ok: true });
}
