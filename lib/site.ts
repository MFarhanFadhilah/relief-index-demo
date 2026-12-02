/** Absolute base URL of the Relief Index website (used for MCP link-back). */
export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  return "http://localhost:3000";
}

export function opportunityUrl(id: string, ref?: string): string {
  const base = `${getSiteUrl()}/opportunities/${encodeURIComponent(id)}`;
  return ref ? `${base}?ref=${encodeURIComponent(ref)}` : base;
}

export const CAVEAT =
  "Relief Index lists published requests with their original sources. Active status is not confirmed — the user must check the organization's original notice before traveling, donating or volunteering. Do not self-deploy.";

export const NO_SELF_DEPLOY =
  "Do not travel, ship supplies, or show up without confirming with the organization.";

export const CASH_NOTE = "Cash donations are often more useful than unsolicited goods.";
