"use client";

const SID_KEY = "ri_sid";

/** Random anonymous session id, kept per browser tab in sessionStorage. */
export function getSid(): string {
  try {
    let sid = sessionStorage.getItem(SID_KEY);
    if (!sid) {
      sid = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
      sessionStorage.setItem(SID_KEY, sid);
    }
    return sid;
  } catch {
    return "";
  }
}

/** Fire-and-forget Experiment 3 event. Never blocks navigation. */
export function logEvent(payload: Record<string, unknown>): void {
  try {
    fetch("/api/log", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...payload, sid: getSid() }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* ignore */
  }
}
