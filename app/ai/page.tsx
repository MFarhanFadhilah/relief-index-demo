import type { Metadata } from "next";
import { headers } from "next/headers";
import CopyButton from "@/components/CopyButton";
import { getSiteUrl } from "@/lib/site";

export const metadata: Metadata = { title: "Use with AI assistants" };
// Render per request so the MCP URL is the deployment you are on (preview, prod or local).
export const dynamic = "force-dynamic";

/** Origin of the current request, falling back to the configured site URL. */
async function requestOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return getSiteUrl();
  const proto = h.get("x-forwarded-proto")?.split(",")[0] ?? (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

const PROMPTS = [
  "I'm a carpenter near Asheville with a free week next month. How can I help with Hurricane Helene recovery?",
  "I can only help remotely. Are there disaster relief volunteer roles I can do from home?",
  "I'd like to donate money to flood recovery in San Angelo, Texas.",
  "I'm a lawyer in Queens — how can I help with disaster recovery?",
];

function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-page px-1.5 py-0.5 font-mono text-[0.85em] text-navy">{children}</code>;
}

export default async function AiPage() {
  const mcpUrl = `${await requestOrigin()}/api/mcp`;
  const cliCmd = `claude mcp add --transport http relief-index ${mcpUrl}`;
  return (
    <div className="mx-auto max-w-4xl px-4 pt-12 sm:px-6">
      <p className="eyebrow">Journey B · AI assistants</p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight text-navy">Use Relief Index from Claude or ChatGPT</h1>
      <p className="mt-4 text-lg text-muted">
        Ask your assistant something like &ldquo;I&apos;m a contractor near Asheville, how can I help with Helene recovery?&rdquo;
        The assistant calls the Relief Index MCP server, which searches the same listings you see on this site. Each result links back
        to its listing page here, where you can check requirements, the source and the status, then open the organization&apos;s original notice.
      </p>

      <section aria-labelledby="url-h" className="mt-8 rounded-2xl border border-line bg-white p-5 shadow-sm">
        <h2 id="url-h" className="text-sm font-semibold uppercase tracking-wide text-muted">MCP server URL</h2>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <code className="min-w-0 flex-1 break-all rounded-lg bg-page px-3 py-2 font-mono text-sm text-navy">{mcpUrl}</code>
          <CopyButton text={mcpUrl} label="Copy URL" />
        </div>
        <p className="mt-2 text-sm text-muted">Streamable HTTP · read-only · no sign-in needed (all data is public).</p>
      </section>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section aria-labelledby="claude-h" className="rounded-2xl border border-line bg-white p-6 shadow-sm">
          <h2 id="claude-h" className="text-xl font-bold text-navy">Claude (claude.ai / Desktop)</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-navy">
            <li>Open <strong>Customize → Connectors</strong> (<strong>Settings → Connectors</strong> on older versions).</li>
            <li>Choose <strong>Add custom connector</strong>.</li>
            <li>Name it <Code>Relief Index</Code> and paste the MCP URL above, then select <strong>Add</strong>. No OAuth is needed.</li>
            <li>In a chat, turn on Relief Index from the tools menu.</li>
          </ol>
          <p className="mt-3 text-xs text-muted">On Team and Enterprise plans, an Owner has to add the connector first. The URL must use the default HTTPS port.</p>
          <h3 className="mt-5 text-sm font-semibold text-navy">Claude Code</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded-lg bg-page px-3 py-2 font-mono text-xs text-navy">{cliCmd}</code>
            <CopyButton text={cliCmd} />
          </div>
        </section>

        <section aria-labelledby="gpt-h" className="rounded-2xl border border-line bg-white p-6 shadow-sm">
          <h2 id="gpt-h" className="text-xl font-bold text-navy">ChatGPT</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-navy">
            <li>Go to <strong>Settings</strong> and turn on <strong>Developer mode</strong>. Depending on your version, it&apos;s under Apps/Connectors → Advanced or under Security and login.</li>
            <li>Create a new app/connector named <Code>Relief Index</Code>.</li>
            <li>Paste the MCP server URL above and set <strong>Authentication: None</strong>.</li>
            <li>Check <strong>I trust this application</strong>, then select <strong>Create</strong>.</li>
            <li>In a new chat, add Relief Index from the tools menu.</li>
          </ol>
          <p className="mt-3 text-xs text-muted">Developer mode needs a paid plan (Plus, Pro, Business, Enterprise or Edu). After the tools change, select <strong>Refresh</strong> on the connector.</p>
        </section>
      </div>

      <section aria-labelledby="prompts-h" className="mt-8">
        <h2 id="prompts-h" className="text-xl font-bold text-navy">Try these prompts</h2>
        <ul className="mt-3 space-y-2">
          {PROMPTS.map((p) => (
            <li key={p} className="flex items-start gap-3 rounded-xl border border-line bg-white p-3">
              <span className="flex-1 text-sm text-navy">&ldquo;{p}&rdquo;</span>
              <CopyButton text={p} />
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted">
          The last prompt has no local match on purpose. Relief Index says so honestly and offers remote and donation options instead of inventing a listing.
        </p>
      </section>

      <section aria-labelledby="tools-h" className="mt-8 rounded-2xl border border-amber-line bg-amber-panel p-6">
        <h2 id="tools-h" className="text-lg font-bold text-navy">What the assistant can and can&apos;t do</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-navy">
          <li>Tools: <Code>search_opportunities</Code>, <Code>get_opportunity</Code>, <Code>list_coverage</Code>, plus <Code>search</Code>/<Code>fetch</Code> for ChatGPT deep research.</li>
          <li>Every answer carries the same caveat as this site: listings are published claims, and nobody has confirmed they&apos;re active. Confirm with the organization before acting.</li>
          <li>It is for people who want to help. If you need help after a disaster, call or text <strong>211</strong>, visit <strong>DisasterAssistance.gov</strong> (FEMA), or call <strong>911</strong> in an emergency.</li>
        </ul>
      </section>
    </div>
  );
}
