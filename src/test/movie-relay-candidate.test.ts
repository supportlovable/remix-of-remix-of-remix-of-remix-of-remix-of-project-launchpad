import { afterEach, describe, expect, it, vi } from "vitest";

const { getMovieRelay } = vi.hoisted(() => ({ getMovieRelay: vi.fn() }));

vi.mock("@/lib/movie-relay", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/movie-relay")>();
  return { ...actual, getMovieRelay };
});

describe("candidate movie relay checks", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("uses the entered relay for catalog requests instead of the saved relay", async () => {
    // The dashboard test runs on the server, where browser globals are absent.
    vi.stubGlobal("window", undefined);
    vi.stubGlobal("document", undefined);
    vi.resetModules();
    const { webRequest } = await import("@/lib/moviebox");
    getMovieRelay.mockResolvedValue("https://old-relay.example.com");
    const requests: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      requests.push(String(input));
      return new Response(JSON.stringify({ code: 0, data: { subjectList: [] } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }));

    await webRequest(
      "GET",
      "/subject/trending?page=0&perPage=18",
      undefined,
      undefined,
      undefined,
      "https://candidate-relay.example.com",
    );

    expect(requests.length).toBeGreaterThan(0);
    expect(requests.every((url) => url.startsWith("https://candidate-relay.example.com/"))).toBe(true);
    expect(getMovieRelay).not.toHaveBeenCalled();
  });

  it("asks MovieBox directly for catalog data and uses the relay only when that is refused", async () => {
    vi.stubGlobal("window", undefined);
    vi.stubGlobal("document", undefined);
    vi.resetModules();
    const { webRequest } = await import("@/lib/moviebox");
    getMovieRelay.mockResolvedValue("https://relay.example.com");
    const requests: string[] = [];
    let refuseDirect = false;
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      requests.push(url);
      if (refuseDirect && url.startsWith("https://h5-api.aoneroom.com/")) return new Response("no", { status: 429 });
      return new Response(JSON.stringify({ code: 0, data: { ok: true } }), { status: 200 });
    }));

    expect(await webRequest("GET", "/subject/trending?page=0&perPage=18")).toEqual({ ok: true });
    expect(requests.every((url) => url.startsWith("https://h5-api.aoneroom.com/"))).toBe(true);

    refuseDirect = true;
    requests.length = 0;
    expect(await webRequest("GET", "/subject/trending?page=1&perPage=18")).toEqual({ ok: true });
    expect(requests.some((url) => url.startsWith("https://relay.example.com/"))).toBe(true);
  });
});
