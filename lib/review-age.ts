/** Age of a source review, computed at request time. */
export const STALE_AFTER_DAYS = 14;
export const STALE_REVIEW_NOTE = "This review is over two weeks old; details may have changed.";

export function daysSinceReview(isoDate: string, now: Date = new Date()): number {
  const reviewed = Date.UTC(+isoDate.slice(0, 4), +isoDate.slice(5, 7) - 1, +isoDate.slice(8, 10));
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.max(0, Math.round((today - reviewed) / 86_400_000));
}

export function isStale(isoDate: string, now: Date = new Date()): boolean {
  return daysSinceReview(isoDate, now) > STALE_AFTER_DAYS;
}

export function relativeAge(days: number): string {
  if (days === 0) return "today";
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}

/** "Nov 11, 2026 (21 days ago)" */
export function reviewedLabel(isoDate: string, now: Date = new Date()): string {
  const date = new Date(`${isoDate}T12:00:00Z`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return `${date} (${relativeAge(daysSinceReview(isoDate, now))})`;
}
