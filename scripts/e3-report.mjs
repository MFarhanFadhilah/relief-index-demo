#!/usr/bin/env node
// Experiment 3 report: time to a valid official next step.
//
// Reads exported Vercel log lines (JSONL; one log entry per line) and prints, per
// `ref` (direct vs mcp), how many sessions reached "Open original notice" and the
// median seconds from the session's first `search`/`view` to its first `open_source`.
//
// Usage: node scripts/e3-report.mjs <logs.jsonl> [more.jsonl ...]
//        cat logs.jsonl | node scripts/e3-report.mjs
//
// Accepts our raw lines ({"type":"relief_index_event",...}) and Vercel export rows
// that wrap them in a "message" field (or print them inside a longer text line).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const MARKERS = ['"type":"relief_index_event"', '"type":"relief_index_mcp"'];

/** Extract our event objects from one exported log line. */
export function parseLine(line) {
  const text = String(line).trim();
  if (!text) return null;
  try {
    const obj = JSON.parse(text);
    if (obj && typeof obj === "object") {
      if (obj.type === "relief_index_event" || obj.type === "relief_index_mcp") return obj;
      for (const key of ["message", "msg", "log", "text"]) {
        if (typeof obj[key] === "string") {
          const inner = parseLine(obj[key]);
          if (inner) return inner;
        }
      }
    }
  } catch {
    /* not JSON on its own: look for our JSON inside the text */
  }
  for (const marker of MARKERS) {
    const at = text.indexOf(marker);
    if (at === -1) continue;
    const start = text.lastIndexOf("{", at);
    const end = text.indexOf("}", at);
    if (start === -1 || end === -1) continue;
    try {
      return JSON.parse(text.slice(start, end + 1));
    } catch {
      /* ignore malformed */
    }
  }
  return null;
}

export function median(values) {
  if (!values.length) return null;
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

/** Compute E3 numbers from raw log lines. */
export function analyze(lines) {
  const events = [];
  const mcpCalls = {};
  let unsessioned = 0;
  for (const line of lines) {
    const e = parseLine(line);
    if (!e) continue;
    if (e.type === "relief_index_mcp") {
      mcpCalls[e.tool] = (mcpCalls[e.tool] ?? 0) + 1;
      continue;
    }
    if (!e.sid) {
      unsessioned++;
      continue;
    }
    events.push(e);
  }

  const bySid = new Map();
  for (const e of events) bySid.set(e.sid, [...(bySid.get(e.sid) ?? []), e]);

  const groups = {};
  for (const [sid, list] of bySid) {
    list.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    const ref = list.some((e) => e.ref === "mcp") ? "mcp" : "direct";
    const g = (groups[ref] ??= { sessions: 0, reached: 0, seconds: [] });
    g.sessions++;
    const start = list.find((e) => e.event === "search" || e.event === "view");
    if (!start) continue;
    const done = list.find((e) => e.event === "open_source" && Date.parse(e.at) >= Date.parse(start.at));
    if (!done) continue;
    g.reached++;
    g.seconds.push({ sid, s: (Date.parse(done.at) - Date.parse(start.at)) / 1000 });
  }

  const summary = {};
  for (const [ref, g] of Object.entries(groups)) {
    summary[ref] = {
      sessions: g.sessions,
      reachedOfficialStep: g.reached,
      medianSeconds: median(g.seconds.map((x) => x.s)),
    };
  }
  return { summary, mcpCalls, unsessioned };
}

function main() {
  const files = process.argv.slice(2);
  const raw = files.length ? files.map((f) => readFileSync(f, "utf8")).join("\n") : readFileSync(0, "utf8");
  const { summary, mcpCalls, unsessioned } = analyze(raw.split(/\r?\n/));

  console.log("Experiment 3: time to a valid official next step (first search/view → first open_source)\n");
  console.log("ref      sessions  reached  median_s");
  for (const ref of ["direct", "mcp"]) {
    const s = summary[ref] ?? { sessions: 0, reachedOfficialStep: 0, medianSeconds: null };
    console.log(
      `${ref.padEnd(8)} ${String(s.sessions).padStart(8)} ${String(s.reachedOfficialStep).padStart(8)} ${(s.medianSeconds == null ? "—" : s.medianSeconds.toFixed(1)).padStart(9)}`,
    );
  }
  const calls = Object.entries(mcpCalls);
  console.log(`\nMCP tool calls: ${calls.length ? calls.map(([t, n]) => `${t}=${n}`).join(", ") : "none"}`);
  if (unsessioned) console.log(`Ignored ${unsessioned} event(s) without a session id (logged before sid was added).`);
  console.log("\nCompare against the Google/ChatGPT baseline: target is ≥30% faster.");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
