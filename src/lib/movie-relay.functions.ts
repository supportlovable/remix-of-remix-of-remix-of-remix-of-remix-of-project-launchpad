import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { isFullWebStream } from "./web-catalog-rules";
import { normalizeRelayUrl, relayRequestUrl, resetMovieRelayCache } from "./movie-relay";

export type RelayCheck = { ok: boolean; message: string };

/**
 * Proves a relay address really works: it must answer like the MovieBox relay,
 * pass a real catalog request through, and stream bytes from a real movie.
 * Every step uses the candidate address, not the previously saved relay.
 */
export async function verifyMovieRelay(input: string): Promise<RelayCheck> {
  const relay = normalizeRelayUrl(input);
  if (!relay) return { ok: false, message: "Enter a full https:// address." };
  const timed = (url: string, init?: RequestInit) =>
    fetch(url, { ...init, signal: AbortSignal.timeout(15000) });
  try {
    const root = await timed(`${relay}/`);
    const rootText = (await root.text()).slice(0, 80);
    if (!/missing u/i.test(rootText)) {
      return { ok: false, message: `This address is not a movie relay (it answered ${root.status}).` };
    }
    const api = await timed(
      relayRequestUrl(relay, "https://h5-api.aoneroom.com/wefeed-h5api-bff/home?host=moviebox.ph"),
      { headers: { referer: "https://mzfi.me/", accept: "application/json" } },
    );
    const body = await api.text();
    if (!api.ok || !body.includes('"code"')) {
      return {
        ok: false,
        message: `Relay is up but MovieBox requests fail (${api.status}${body ? `: ${body.slice(0, 80)}` : ""}).`,
      };
    }
    const file = await checkMovieFile(relay);
    if (!file.ok) return file;
    resetMovieRelayCache();
    return { ok: true, message: "Relay works — a real movie file streamed through it." };
  } catch (e) {
    return { ok: false, message: `Could not reach the relay: ${e instanceof Error ? e.message : String(e)}` };
  }
}

export const testMovieRelay = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ url: z.string().max(300) }).parse(d))
  .handler(async ({ data }): Promise<RelayCheck> => verifyMovieRelay(data.url));

type ProbeSubject = {
  subjectId?: unknown;
  subjectType?: unknown;
  detailPath?: unknown;
  title?: unknown;
};

/** Titles to try for the file test: movies first, then series, a few of each. */
export function probeCandidates<T extends { subjectType?: unknown }>(subjects: T[]): T[] {
  const movies = subjects.filter((s) => Number(s.subjectType) === 1);
  const series = subjects.filter((s) => Number(s.subjectType) === 2);
  return [...movies.slice(0, 3), ...series.slice(0, 3)];
}

/** Streams the first KB of a real catalog movie through the candidate relay. */
export async function checkMovieFile(relay: string): Promise<RelayCheck> {
  const { webRequest } = await import("./moviebox");
  // Trending is often all series, so a series episode is an equally valid probe.
  const found: ProbeSubject[] = [];
  for (let page = 0; page < 3 && !found.some((s) => Number(s.subjectType) === 1); page++) {
    const feed = await webRequest(
      "GET",
      `/subject/trending?page=${page}&perPage=18`,
      undefined,
      undefined,
      undefined,
      relay,
    );
    const subjects: ProbeSubject[] = Array.isArray(feed?.subjectList) ? feed.subjectList : [];
    found.push(
      ...subjects.filter(
        (subject) =>
          typeof subject.subjectId !== "undefined" &&
          typeof subject.detailPath === "string" &&
          subject.detailPath.length > 0,
      ),
    );
  }
  const candidates = probeCandidates(found);
  if (!candidates.length) return { ok: false, message: "Relay passes MovieBox requests, but no title was found to test the file stream." };

  const domainData = await webRequest(
    "GET",
    "/media-player/get-domain",
    undefined,
    undefined,
    undefined,
    relay,
  ).catch(() => null);
  const domain = typeof domainData === "string" && domainData.startsWith("https://")
    ? domainData.replace(/\/+$/, "")
    : "https://mzfi.me";

  let info: any = null;
  search: for (const title of candidates) {
    const subjectId = String(title.subjectId);
    const detailPath = String(title.detailPath);
    const part = Number(title.subjectType) === 1 ? 0 : 1;
    const playPath = `/subject/play?subjectId=${encodeURIComponent(subjectId)}&se=${part}&ep=${part}&detailPath=${encodeURIComponent(detailPath)}&streamSignType=1`;
    const playReferer = `${domain}/spa/videoPlayPage/movies/${encodeURIComponent(detailPath)}?id=${subjectId}&detailSe=${part}&detailEp=${part}&lang=en`;
    for (const host of [domain, "https://h5-api.aoneroom.com"]) {
      info = await webRequest("GET", playPath, undefined, host, playReferer, relay).catch(() => null);
      if (Array.isArray(info?.streams) && info.streams.some(isFullWebStream)) break search;
    }
  }
  const streams: any[] = Array.isArray(info?.streams) ? info.streams : [];
  const first = streams.find(
    (stream) => isFullWebStream(stream) && typeof stream?.url === "string" && stream.url.startsWith("https://"),
  );
  if (!first) return { ok: false, message: "Relay passes MovieBox requests, but no movie file was available to test." };

  const res = await fetch(relayRequestUrl(relay, first.url), {
    headers: {
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
      accept: "*/*",
      referer: `${domain}/`,
      range: "bytes=0-1023",
    },
    signal: AbortSignal.timeout(20000),
  });
  const text = res.status === 206 || res.ok ? "" : (await res.text()).slice(0, 60);
  await res.body?.cancel().catch(() => undefined);
  if (res.status !== 206 && !res.ok) {
    return {
      ok: false,
      message: `MovieBox's movie file server refuses this relay (${res.status} ${text.trim()}). ${res.status === 426 ? "It blocks Railway, Render and Cloudflare servers: host the relay on Netlify Edge Functions or Deno Deploy instead." : "Host the relay with a different provider."}`,
    };
  }
  return { ok: true, message: "ok" };
}

/** Called after saving so this server instance picks up the new address now. */
export const refreshMovieRelay = createServerFn({ method: "POST" }).handler(async () => {
  resetMovieRelayCache();
  return { ok: true };
});
