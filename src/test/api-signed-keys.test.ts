import { afterEach, describe, expect, it, vi } from "vitest";
import { signApiKey, verifySignedKey } from "@/lib/api-signing.server";

// Simulates Firestore's "daily read quota used up" answer for every read.
function quotaExhausted() {
  vi.stubGlobal("fetch", vi.fn(async () => new Response('{"error":{"code":429}}', { status: 429 })));
}
afterEach(() => vi.unstubAllGlobals());

const req = (token: string) => new Request("https://site.test/api/public/v1/search?q=a", { headers: { authorization: `Bearer ${token}` } });

describe("signed API keys", () => {
  it("rejects a tampered key", async () => {
    const t = await signApiKey({ t: "admin", v: 1 });
    expect(await verifySignedKey(t)).not.toBeNull();
    expect(await verifySignedKey(t.slice(0, -2) + "xx")).toBeNull();
  });

  // Deactivation, the API switch and site whitelists cannot be checked then,
  // so a valid signature alone must not let a caller in.
  it.each([
    ["admin", { t: "admin", v: 1 }],
    ["paid developer", { t: "dev", u: "user1", p: "api_developer", e: Date.now() + 86_400_000, i: Date.now() }],
    ["expired developer", { t: "dev", u: "user2", p: "api_pro", e: Date.now() - 1000, i: Date.now() }],
  ] as const)("refuses a signed %s key while permissions cannot be read", async (_name, payload) => {
    quotaExhausted();
    const { checkApiAccess, resetApiTokenCache } = await import("@/lib/api-token");
    resetApiTokenCache();
    const r = await checkApiAccess(req(await signApiKey(payload)), {}, "https://site.test");
    expect(r.denied?.status).toBe(503);
  });
});
