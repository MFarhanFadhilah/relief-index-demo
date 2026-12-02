"use client";
import { logEvent } from "./log-event";

/** "Open original notice" — logs open_source (Experiment 3) and then navigates. */
export default function OpenSourceButton({ id, href, refParam }: { id: string; href: string; refParam?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => logEvent({ event: "open_source", id, ref: refParam ?? "" })}
      className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal px-5 py-3 text-base font-semibold text-white shadow-sm hover:bg-teal-dark"
    >
      Open original notice <span aria-hidden="true">↗</span>
      <span className="sr-only">(opens the organization&apos;s page in a new tab)</span>
    </a>
  );
}
