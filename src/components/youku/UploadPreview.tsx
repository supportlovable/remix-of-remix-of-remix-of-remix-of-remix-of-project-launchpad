import { Link } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { useState } from "react";
import { useSubscription } from "@/hooks/useSubscription";
import type { LuoTitle } from "@/lib/luo";

/** Expanded card for our own uploads; plays muted only for accounts that may play. */
export function UploadPreview({ item, to }: { item: LuoTitle; to: "/luo/$id" | "/luganda/$id" | "/teso/$id" }) {
  const { canPlay } = useSubscription();
  const [failed, setFailed] = useState(false);
  const art = item.backdrop_url ?? item.poster_url;
  // A series has no single file to preview; it shows its artwork.
  const src = canPlay && item.kind !== "series" && !failed ? item.video_url : null;
  return (
    <>
      <div className="relative aspect-video overflow-hidden bg-background">
        {src ? (
          <video aria-label={`Video preview of ${item.title}`} src={src} autoPlay muted playsInline loop preload="none" poster={art ?? undefined} className="size-full object-cover" onError={() => setFailed(true)} />
        ) : art ? (
          <img src={art} alt="" width={640} height={360} className="size-full object-cover" />
        ) : null}
        <span className="absolute bottom-2 left-3 rounded-sm bg-background/80 px-2 py-1 text-[10px] font-semibold text-foreground">{src ? "Now previewing · Muted" : "MOVIE MAX"}</span>
      </div>
      <div className="p-4">
        <h3 className="text-base font-bold text-foreground">{item.title}</h3>
        <p className="mt-2 text-xs text-muted-foreground">{[item.year, item.kind === "series" ? "Series" : "Movie", item.genre].filter(Boolean).join(" · ")}</p>
        {item.description && <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-foreground/75">{item.description}</p>}
        <Link to={to} params={{ id: item.id }} className="mt-4 flex h-10 items-center justify-center gap-2 rounded-md bg-brand text-sm font-semibold text-brand-foreground hover:brightness-110">
          <Play className="size-4 fill-current" />
          Play now
        </Link>
        {!canPlay && <p className="mt-2 text-center text-[10px] text-muted-foreground">Sign in with an active subscription to preview.</p>}
      </div>
    </>
  );
}
