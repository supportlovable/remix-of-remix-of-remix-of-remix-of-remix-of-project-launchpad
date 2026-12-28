import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { UploadPreview } from "@/components/youku/UploadPreview";
import { toItem } from "@/lib/moviebox";
import type { LuoTitle } from "@/lib/luo";

const access = { canPlay: false };
vi.mock("@/hooks/useSubscription", () => ({ useSubscription: () => access }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a> }));

const movie = { id: "a", title: "Movie A", kind: "movie", language: "luo", poster_url: "p.jpg", backdrop_url: null, video_url: "https://files.example/a.mp4", description: null, genre: null, year: 2026 } as LuoTitle;

describe("movie hover preview", () => {
  afterEach(cleanup);
  it("plays nothing without a subscription", () => {
    access.canPlay = false;
    expect(render(<UploadPreview item={movie} to="/luo/$id" />).container.querySelector("video")).toBeNull();
  });
  it("plays the movie muted for a subscriber", () => {
    access.canPlay = true;
    const video = render(<UploadPreview item={movie} to="/luo/$id" />).container.querySelector("video");
    expect(video?.getAttribute("src")).toBe(movie.video_url);
    expect(video?.muted).toBe(true);
  });
});

describe("outside adverts", () => {
  it("are never listed as titles", () => {
    expect(toItem({ subjectId: "0", title: "MEGA SALE" })).toBeNull();
    expect(toItem({ subjectId: "12", title: "A Film" })?.id).toBe("12");
  });
});
