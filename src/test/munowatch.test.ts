import { describe, expect, it } from "vitest";
import { canPlayMunowatch, fillMunowatchTimes, httpsOnly, sortMunowatchNewest, tokenSubject, toMunowatchCard, toMunowatchTitle } from "@/lib/munowatch";

const jwt = (payload: object) => `x.${btoa(JSON.stringify(payload)).replace(/=+$/, "")}.y`;

describe("Munowatch playback rule", () => {
  it("plays for an active subscription", () => expect(canPlayMunowatch({ issubscriber: true, paid_for: "1" })).toBe(true));
  it("plays free titles (paid_for \"0\")", () => expect(canPlayMunowatch({ issubscriber: false, paid_for: "0" })).toBe(true));
  it("blocks paid titles without a subscription", () => expect(canPlayMunowatch({ issubscriber: false, paid_for: "1" })).toBe(false));
  it("never hands out a video address for a locked title", () => {
    const t = toMunowatchTitle({ preview: { id: 5, video_title: "Locked", issubscriber: false, paid_for: "1", playingUrl: "https://cdn/x.mp4" } });
    expect(t?.playbackUrl).toBeNull();
    expect(t?.locked).toBe(true);
  });
  it("upgrades an allowed http address to https", () => {
    const t = toMunowatchTitle({ preview: { id: 5, video_title: "Free", paid_for: "0", playingUrl: "http://cdn.example/x.mp4" } });
    expect(t?.playbackUrl).toBe("https://cdn.example/x.mp4");
  });
  it("rejects non-web addresses", () => expect(httpsOnly("javascript:alert(1)")).toBeNull());
});

describe("Munowatch catalogue", () => {
  it("reads the account id from the token subject", () => expect(tokenSubject(jwt({ sub: 1598010 }))).toBe(1598010));
  it("lists the latest titles first and drops repeats", () => {
    const cards = [
      { id: 10, title: "Old", timestamp: "1700000000" },
      { id: 30, title: "Newest", timestamp: "1800000000" },
      { id: 10, title: "Old", timestamp: "1700000000" },
      { id: 20, title: "Middle", timestamp: "1750000000" },
    ].map(toMunowatchCard).filter((c) => c !== null);
    expect(sortMunowatchNewest(cards).map((c) => c.id)).toEqual([30, 20, 10]);
  });
  it("orders undated titles by newest id", () => {
    const cards = [{ id: 5, title: "A" }, { id: 9, title: "B" }].map(toMunowatchCard).filter((c) => c !== null);
    const sorted = fillMunowatchTimes(sortMunowatchNewest(cards), 1000);
    expect(sorted.map((c) => c.id)).toEqual([9, 5]);
    expect(sorted[0]!.at).toBeGreaterThan(sorted[1]!.at);
  });
  it("never sends a video address in posters", () => {
    const card = toMunowatchCard({ id: 1, title: "X", playingurl: "https://cdn/x.mp4" });
    expect(JSON.stringify(card)).not.toContain("cdn/x.mp4");
  });
});
