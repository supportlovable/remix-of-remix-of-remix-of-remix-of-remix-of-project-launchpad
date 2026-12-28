import { describe, expect, it } from "vitest";
import { automationDenied, BLOCKED_AUTOMATION, blockedAutomation } from "@/lib/site-protection";

const request = (agent: string, method = "GET", path = "/") => new Request(`https://movie-max.site${path}`, { method, headers: { "user-agent": agent } });

describe("public browsing protection", () => {
  it.each(BLOCKED_AUTOMATION)("blocks recognised automated reads from %s", (agent) => {
    expect(blockedAutomation(request(`Mozilla/5.0 (compatible; ${agent}/1.0)`))).toBe(true);
    expect(automationDenied(request(agent))?.status).toBe(403);
  });
  it("keeps normal browsers, native apps, search indexing and authorised API clients reachable", () => {
    for (const agent of ["Mozilla/5.0 Chrome/131.0 Safari/537.36", "MovieMaxTV/1.1", "MovieMaxAndroid/1.1", "Electron/45.0", "Googlebot/2.1", "curl/8.0", "python-requests/2.32"]) {
      expect(automationDenied(request(agent))).toBeNull();
    }
    expect(automationDenied(request(""))).toBeNull();
  });
  it("does not block writes, payment callbacks or browser preflights by agent name", () => {
    expect(automationDenied(request("GPTBot", "POST", "/api/payment/webhook"))).toBeNull();
    expect(automationDenied(request("GPTBot", "OPTIONS"))).toBeNull();
  });
  it("refuses API and server-function reads too, with an uncacheable empty HEAD response", async () => {
    expect(automationDenied(request("Firecrawl", "GET", "/api/public/v1/movies/home"))?.status).toBe(403);
    expect(automationDenied(request("GPTBot", "GET", "/_serverFn/example"))?.status).toBe(403);
    const response = automationDenied(request("HTTrack", "HEAD"));
    expect(response?.headers.get("cache-control")).toContain("no-store");
    expect(await response?.text()).toBe("");
  });
  it("keeps the public API guide open to the assistants the guide page links to", () => {
    expect(automationDenied(request("ChatGPT-User", "GET", "/doc.md"))).toBeNull();
    expect(automationDenied(request("ChatGPT-User", "GET", "/doc.md.evil"))?.status).toBe(403);
  });
});
