import { useEffect, useState } from "react";
import { Download, Heart, MessageCircle, Share2, FileText, Check } from "lucide-react";
import { DownloadDialog } from "./DownloadDialog";

type Cast = { name: string; character: string | null; avatar: string | null };

type StreamSource = {
  id: string;
  url: string;
  resolution: number;
  codec: string | null;
  size: string | null;
  captions: { label: string; url: string }[];
};

type Comment = { id: string; name: string; text: string; at: number };

type Props = {
  titleId: string;
  titleName: string;
  description: string | null;
  cast: Cast[];
  sources: StreamSource[];
  downloadName: string;
  shareImage?: string | null;
  blobDownload?: boolean | undefined;
  catalogId?: string | undefined;
  season?: number | undefined;
  episode?: number | undefined;
  seasons?: { season: number; episodes: number }[] | undefined;
};

const round = "relative grid size-[42px] shrink-0 place-items-center rounded-full transition-colors";
const idle = `${round} bg-foreground/[0.06] text-foreground hover:bg-foreground/[0.14]`;
const on = `${round} bg-primary text-primary-foreground`;

export function TitleActions({
  titleId,
  titleName,
  description,
  cast,
  sources,
  downloadName,
  shareImage,
  blobDownload,
  catalogId,
  season,
  episode,
  seasons,
}: Props) {
  const [panel, setPanel] = useState<"synopsis" | "comments" | null>(null);
  const [liked, setLiked] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("appAction") !== "download") return;
    setDownloadOpen(true);
    url.searchParams.delete("appAction");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, [titleId]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [draft, setDraft] = useState("");

  const likeKey = `luofilm:like:${titleId}`;
  const commentKey = `luofilm:comments:${titleId}`;

  const [likeCount, setLikeCount] = useState<number | null>(null);

  useEffect(() => {
    try {
      setLiked(localStorage.getItem(likeKey) === "1");
      setComments(JSON.parse(localStorage.getItem(commentKey) ?? "[]"));
    } catch {
      /* storage unavailable */
    }
    let alive = true;
    void (async () => {
      const { fdb } = await import("@/lib/fdb");
      const { deviceId } = await import("@/lib/devices");
      const { data } = await fdb.from("title_likes").select("*").eq("title_id", titleId);
      if (!alive) return;
      const rows = data ?? [];
      setLikeCount(rows.length);
      const me = deviceId();
      if (rows.some((r: { device_id?: string }) => r.device_id === me)) setLiked(true);
    })().catch(() => {});
    return () => {
      alive = false;
    };
  }, [likeKey, commentKey, titleId]);

  const toggleLike = () => {
    const next = !liked;
    setLiked(next);
    setLikeCount((c) => Math.max(0, (c ?? 0) + (next ? 1 : -1)));
    try {
      localStorage.setItem(likeKey, next ? "1" : "0");
    } catch {
      /* ignore */
    }
    void (async () => {
      const { fdb, nowIso } = await import("@/lib/fdb");
      const { deviceId } = await import("@/lib/devices");
      const dev = deviceId();
      const id = `${titleId}_${dev}`.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 300);
      if (next) await fdb.from("title_likes").upsert({ id, title_id: titleId, device_id: dev, created_at: nowIso() });
      else await fdb.from("title_likes").delete().eq("id", id);
    })().catch(() => {});
  };
  const likeLabel = (base: string) => (likeCount ? `${base} · ${likeCount.toLocaleString()}` : base);

  const share = async () => {
    if (typeof window === "undefined") return;
    const shared = new URL(window.location.href);
    shared.searchParams.set("shareTitle", titleName);
    if (description) shared.searchParams.set("shareDescription", description.slice(0, 155));
    if (shareImage?.startsWith("https://")) shared.searchParams.set("shareImage", shareImage);
    const url = shared.toString();
    try {
      if (navigator.share) {
        await navigator.share({ title: titleName, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* user dismissed */
    }
  };

  const addComment = () => {
    const text = draft.trim();
    if (!text) return;
    const next = [{ id: crypto.randomUUID(), name: "You", text, at: Date.now() }, ...comments];
    setComments(next);
    setDraft("");
    try {
      localStorage.setItem(commentKey, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const toggle = (value: "synopsis" | "comments") =>
    setPanel((current) => (current === value ? null : value));

  return (
    <div className="mt-4">
      <div className="flex items-center gap-4 sm:gap-5">
        <button
          type="button"
          onClick={() => toggle("synopsis")}
          aria-pressed={panel === "synopsis"}
          aria-label="Synopsis"
          title="Synopsis"
          className={panel === "synopsis" ? on : idle}
        >
          <FileText className="size-[18px]" />
        </button>

        <button
          type="button"
          onClick={() => setDownloadOpen(true)}
          data-tour="download"
          aria-label="Download"
          title="Download"
          className={idle}
        >
          <Download className="size-[18px]" />
        </button>

        <button type="button" onClick={share} aria-label={copied ? "Copied" : "Share"} title={copied ? "Link copied" : "Share"} className={idle}>
          {copied ? <Check className="size-[18px] text-primary" /> : <Share2 className="size-[18px]" />}
        </button>

        <button
          type="button"
          onClick={toggleLike}
          aria-pressed={liked}
          aria-label={likeLabel(liked ? "Liked" : "Like")}
          title={liked ? "Liked" : "Like"}
          className={liked ? on : idle}
        >
          <Heart className={`size-[18px] ${liked ? "fill-current" : ""}`} />
          {!!likeCount && (
            <span className="absolute -right-1 -top-1 rounded-full bg-muted px-1 text-[10px] leading-4 text-foreground">
              {likeCount.toLocaleString()}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => toggle("comments")}
          aria-pressed={panel === "comments"}
          aria-label={comments.length ? `Comment (${comments.length})` : "Comment"}
          title="Comment"
          className={panel === "comments" ? on : idle}
        >
          <MessageCircle className="size-[18px]" />
        </button>
      </div>

      {panel === "synopsis" && (
        <div className="mt-3 rounded-lg bg-card p-4">
          <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
            {description ?? "No synopsis available for this title yet."}
          </p>

          {!!cast.length && (
            <>
              <h3 className="mt-4 text-[11px] uppercase tracking-widest text-muted-foreground">
                Cast &amp; crew
              </h3>
              <div className="mt-2 flex gap-3 overflow-x-auto pb-1">
                {cast.map((person) => (
                  <div
                    key={`${person.name}-${person.character ?? ""}`}
                    className="w-20 shrink-0 text-center"
                  >
                    <div className="mx-auto size-20 overflow-hidden rounded-full bg-muted ring-1 ring-border">
                      {person.avatar ? (
                        <img
                          src={person.avatar}
                          alt={person.name}
                          loading="lazy"
                          className="size-full object-cover"
                        />
                      ) : (
                        <div className="grid size-full place-items-center text-sm font-bold text-muted-foreground">
                          {person.name.slice(0, 1)}
                        </div>
                      )}
                    </div>
                    <p className="mt-1.5 truncate text-[11px] font-semibold text-foreground">
                      {person.name}
                    </p>
                    {person.character && (
                      <p className="truncate text-[10px] text-muted-foreground">
                        {person.character}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {panel === "comments" && (
        <div className="mt-3 rounded-lg bg-card p-4">
          <div className="flex gap-2">
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && addComment()}
              placeholder="Add a comment…"
              className="min-w-0 flex-1 rounded-full bg-background px-4 py-2 text-sm text-foreground outline-none ring-1 ring-border focus:ring-brand"
            />
            <button
              onClick={addComment}
              className="rounded-full bg-brand px-4 py-2 text-xs font-bold text-brand-foreground"
            >
              Post
            </button>
          </div>
          <div className="mt-3 space-y-3">
            {comments.length ? (
              comments.map((comment) => (
                <div key={comment.id} className="flex gap-2">
                  <div className="grid size-8 shrink-0 place-items-center rounded-full bg-brand/20 text-[11px] font-bold text-brand">
                    {comment.name.slice(0, 1)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground">
                      {comment.name} · {new Date(comment.at).toLocaleDateString()}
                    </p>
                    <p className="break-words text-sm text-foreground">{comment.text}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-muted-foreground">
                No comments yet — be the first to say something.
              </p>
            )}
          </div>
        </div>
      )}

      <DownloadDialog
        open={downloadOpen}
        onClose={() => setDownloadOpen(false)}
        sources={sources}
        baseName={downloadName}
        blobDownload={blobDownload}
        catalogId={catalogId}
        season={season}
        episode={episode}
        seasons={seasons}
        titleName={titleName}
      />
    </div>
  );
}
