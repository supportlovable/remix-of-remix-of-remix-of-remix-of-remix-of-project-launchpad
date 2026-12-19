/**
 * Movi Player wrapper — plays MKV / HEVC / AV1 / 4K files the browser's
 * native <video> can't. Loaded only in the browser (WASM + custom element).
 */
import { createElement, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { createClientOnlyFn } from "@tanstack/react-start";

// The player includes a large decoder used only by the browser. An explicit
// boundary keeps it out of the Worker while preserving the lazy browser load.
const loadMoviPlayer = createClientOnlyFn(() => import("movi-player/element"));

export function MoviVideo({ src, poster, className }: { src: string; poster?: string | undefined; className?: string | undefined }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    loadMoviPlayer().then(() => alive && setReady(true)).catch(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);
  if (!ready)
    return (
      <div className={`grid place-items-center bg-muted ${className ?? ""}`}>
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  return createElement("movi-player", {
    src,
    poster,
    controls: true,
    autoplay: true,
    class: className,
    style: { display: "block" },
  });
}

export const needsMovi = (name: string) => /\.(mkv|avi|ts|m2ts|webm|mov|flv|wmv)(\?|$)/i.test(name) || /\b(hevc|x265|h265|av1|10bit)\b/i.test(name);
