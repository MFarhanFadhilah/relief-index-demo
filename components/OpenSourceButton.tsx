"use client";

/** "Open original notice" — logs open_source (Experiment 3) and then navigates. */
export default function OpenSourceButton({ id, href, refParam }: { id: string; href: string; refParam?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        try {
          fetch("/api/log", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ event: "open_source", id, ref: refParam ?? "" }),
            keepalive: true,
          }).catch(() => {});
        } catch {
          /* never block the handoff */
        }
      }}
      className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal px-5 py-3 text-base font-semibold text-white shadow-sm hover:bg-teal-dark"
    >
      Open original notice <span aria-hidden="true">↗</span>
      <span className="sr-only">(opens the organization&apos;s page in a new tab)</span>
    </a>
  );
}
