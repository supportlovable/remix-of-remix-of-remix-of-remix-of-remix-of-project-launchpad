import { describe, expect, it } from "vitest";
import { normalizeRelayUrl, relayRequestUrl } from "@/lib/movie-relay";
import { probeCandidates } from "@/lib/movie-relay.functions";

describe("movie relay setting", () => {
  it("accepts the admin's https relay and strips the trailing slash", () => {
    expect(normalizeRelayUrl(" https://function-bun-production-bb9ef598.up.railway.app/ ")).toBe(
      "https://function-bun-production-bb9ef598.up.railway.app",
    );
  });
  it("rejects non-https or junk addresses", () => {
    expect(normalizeRelayUrl("http://relay.example.com")).toBeNull();
    expect(normalizeRelayUrl("not a url")).toBeNull();
    expect(normalizeRelayUrl("")).toBeNull();
  });
  it("builds the ?u= request the relay expects", () => {
    expect(relayRequestUrl("https://r.example.com/", "https://a.aoneroom.com/x?y=1")).toBe(
      "https://r.example.com/?u=https%3A%2F%2Fa.aoneroom.com%2Fx%3Fy%3D1",
    );
  });
});

describe("relay file test titles", () => {
  it("still finds a title to test when trending holds only series", () => {
    const onlySeries = [{ subjectType: 2, id: "a" }, { subjectType: 2, id: "b" }];
    expect(probeCandidates(onlySeries)).toEqual(onlySeries);
  });
  it("tries movies before series", () => {
    expect(probeCandidates([{ subjectType: 2 }, { subjectType: 1 }])[0]).toEqual({ subjectType: 1 });
  });
});
