/** A first layer, not proof of identity: callers can disguise their User-Agent. */
export const BLOCKED_AUTOMATION = [
  "GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-Web",
  "Claude-User", "Claude-SearchBot", "PerplexityBot", "Perplexity-User",
  "Google-Extended", "CCBot", "Amazonbot", "Bytespider", "Diffbot",
  "cohere-ai", "cohere-training-data-crawler", "Applebot-Extended",
  "Firecrawl", "HTTrack", "Scrapy", "SiteSucker", "WebCopier",
] as const;

export function blockedAutomation(request: Request): boolean {
  // Do not challenge payment callbacks, writes or browser preflights.
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  // The public API guide stays readable: the "Ask ChatGPT / Claude" links open it, and it holds no data.
  if (new URL(request.url).pathname === "/doc.md") return false;
  const agent = request.headers.get("user-agent") ?? "";
  return BLOCKED_AUTOMATION.some((name) => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9_-])${escaped}($|[^a-z0-9_-])`, "i").test(agent);
  });
}

export function automationDenied(request: Request): Response | null {
  if (!blockedAutomation(request)) return null;
  return new Response(request.method === "HEAD" ? null : "MOVIE MAX: automated collection and website copying are not authorised.", {
    status: 403,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "vary": "User-Agent",
    },
  });
}