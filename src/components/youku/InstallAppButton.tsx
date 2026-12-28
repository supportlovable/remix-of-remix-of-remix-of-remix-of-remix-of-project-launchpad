import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Download, ExternalLink, MonitorDown, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getFbAuth } from "@/lib/firebase";
import { buildOpenInAppUrl, isAndroidBrowser, isNativeApp, isTvApp } from "@/lib/native-app";
import { DESKTOP_RELEASE } from "@/lib/desktop-release";

/**
 * Android phones: open this same page in the Movie max app (signed in as the same
 * account), or download the app when it is not installed yet.
 */
function openInApp() {
  let session: string | null = null;
  try {
    const user = getFbAuth().currentUser;
    if (user) session = JSON.stringify(user.toJSON());
  } catch { /* signed out */ }
  const apk = `${window.location.origin}/downloads/MovieMax.apk`;
  window.location.href = buildOpenInAppUrl(window.location.pathname + window.location.search, apk, session);
}

type AppVersion = { versionName?: string; notes?: string };

/** Android: a real APK download (works in Chrome and in-app browsers), plus "open in app" for installed phones. */
function AndroidAppDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [info, setInfo] = useState<AppVersion | null>(null);
  useEffect(() => {
    if (!open || info) return;
    fetch("/app-update.json", { cache: "no-store" }).then((r) => r.json()).then(setInfo).catch(() => setInfo({}));
  }, [open, info]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="z-[200] max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Smartphone className="size-5 text-app-accent" />Movie max app</DialogTitle>
          <DialogDescription>
            Android app{info?.versionName ? ` · version ${info.versionName}` : ""}. Watch, download and get new movie alerts.
          </DialogDescription>
        </DialogHeader>
        <Button asChild className="app-gradient h-12 gap-2 rounded-xl text-base font-bold text-app-accent-foreground">
          <a href="/downloads/MovieMax.apk" download="MovieMax.apk" type="application/vnd.android.package-archive" onClick={() => setTimeout(() => onOpenChange(false), 400)}>
            <Download className="size-5" />Download app
          </a>
        </Button>
        <Button variant="secondary" onClick={openInApp} className="h-11 gap-2 rounded-xl">
          <ExternalLink className="size-4" />Already installed? Open in app
        </Button>
        <p className="text-xs text-muted-foreground">
          After downloading, open MovieMax.apk and tap Install. If asked, allow installing from this browser.
        </p>
      </DialogContent>
    </Dialog>
  );
}

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

// Same-origin attachment streams the public R2 mirror with the real filename.
export const desktopSetup = DESKTOP_RELEASE;

/** Device type comes from the browser itself, never the window width, so a resized desktop browser still gets the desktop setup. */
export function desktopMode(): "windows" | "electron" | null {
  const ua = navigator.userAgent;
  if (/Electron/i.test(ua)) return "electron";
  return /Windows NT/i.test(ua) && !/Mobile|Android/i.test(ua) ? "windows" : null;
}

const toolClass = "flex shrink-0 flex-col items-center gap-1 text-[10px] leading-none text-foreground/60 transition-colors hover:text-foreground";

/** `tool` draws it as one of the header's small icon shortcuts instead of a pill. */
export function InstallAppButton({ tool = false }: { tool?: boolean } = {}) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [androidOpen, setAndroidOpen] = useState(false);
  const [mode, setMode] = useState<"web" | "android" | "native" | "desktop" | "electron">("web");
  useEffect(() => {
    const desk = desktopMode();
    setMode(isTvApp() ? "electron" : isNativeApp() ? "native" : isAndroidBrowser() ? "android" : desk === "electron" ? "electron" : desk === "windows" ? "desktop" : "web");
  }, []);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)");
    const sync = () => {
      let remembered = false;
      try { remembered = localStorage.getItem("moviemax-app-installed") === "yes"; } catch { /* unavailable */ }
      setInstalled(remembered || standalone.matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    };
    const ready = (event: Event) => {
      event.preventDefault(); setInstalled(false); setPrompt(event as InstallPrompt);
      try { localStorage.removeItem("moviemax-app-installed"); } catch { /* unavailable */ }
    };
    const done = () => {
      setInstalled(true); setPrompt(null);
      try { localStorage.setItem("moviemax-app-installed", "yes"); } catch { /* unavailable */ }
    };
    sync();
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", done);
    standalone.addEventListener("change", sync);
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", done);
      standalone.removeEventListener("change", sync);
    };
  }, []);
  const install = async () => {
    if (!prompt || busy) return;
    setBusy(true);
    try {
      await prompt.prompt();
      const result = await prompt.userChoice;
      if (result.outcome === "accepted") {
        setInstalled(true);
        try { localStorage.setItem("moviemax-app-installed", "yes"); } catch { /* unavailable */ }
      }
    } finally { setPrompt(null); setBusy(false); }
  };
  if (mode === "native") return <Button size="sm" variant="secondary" aria-label="Check app updates" onClick={() => (window as unknown as { MovieMaxApp?: { checkUpdates?: () => void } }).MovieMaxApp?.checkUpdates?.()} className="h-9 shrink-0 gap-1 rounded-full bg-app-install px-2 text-[11px] font-bold text-app-install-foreground"><Download className="size-3.5" />App</Button>;
  if (mode === "electron") return null;
  if (tool) {
    const inner = (
      <>
        <MonitorDown className="size-5" aria-hidden="true" /> App
      </>
    );
    if (mode === "desktop")
      return (
        <a href={desktopSetup.url} download={desktopSetup.filename} aria-label="Install the Movie max desktop app" className={toolClass}>
          {inner}
        </a>
      );
    if (mode === "android")
      return (
        <>
          <AndroidAppDialog open={androidOpen} onOpenChange={setAndroidOpen} />
          <button type="button" onClick={() => setAndroidOpen(true)} aria-label="Download the Movie max app" className={toolClass}>
            {inner}
          </button>
        </>
      );
    if (prompt && !installed)
      return (
        <button type="button" onClick={() => void install()} disabled={busy} aria-label="Download app" className={toolClass}>
          {inner}
        </button>
      );
    // Browsers without a one-click install get the app page with every download.
    return (
      <Link to="/app" className={toolClass}>
        {inner}
      </Link>
    );
  }
  if (mode === "desktop") {
    // Real installable Windows desktop app (single setup .exe installer).
    return (
      <span className="shrink-0 rounded-full bg-app-install" title="Install the Movie max desktop app for Windows">
        <Button asChild size="sm" variant="secondary" className="h-9 w-auto gap-1 px-2 max-[350px]:h-8 max-[350px]:px-1.5 max-[350px]:text-[10px] max-[350px]:[&_svg]:hidden rounded-full bg-app-install font-bold uppercase tracking-normal text-app-install-foreground hover:bg-app-install/90 sm:h-8 sm:px-3.5 sm:text-[12px] [&_svg]:size-5 sm:[&_svg]:size-3.5">
          <a href={desktopSetup.url} download={desktopSetup.filename} aria-label="Install the Movie max desktop app">
            <Download aria-hidden="true" strokeWidth={2} />
            <span className="inline">Install</span>
          </a>
        </Button>
      </span>
    );
  }
  if (mode === "android") {
    return (
      <span className="shrink-0 rounded-full bg-app-install" title="Download the Movie max app">
        <AndroidAppDialog open={androidOpen} onOpenChange={setAndroidOpen} />
        <Button size="sm" variant="secondary" onClick={() => setAndroidOpen(true)} aria-label="Download the Movie max app"
          className="h-9 w-auto gap-1 px-2 max-[350px]:h-8 max-[350px]:px-1.5 max-[350px]:text-[10px] max-[350px]:[&_svg]:hidden rounded-full bg-app-install font-bold uppercase tracking-normal text-app-install-foreground hover:bg-app-install/90 sm:h-8 sm:w-auto sm:px-3.5 sm:text-[12px] [&_svg]:size-5 sm:[&_svg]:size-3.5">
          <Download aria-hidden="true" strokeWidth={2} />
          <span className="inline">App</span>
        </Button>
      </span>
    );
  }
  if (installed) return null;
  return (
    <span className="shrink-0 rounded-full bg-app-install" title={!prompt ? "App installation is not available in this browser yet" : "Install MOVIE MAX"}>
      <Button size="sm" variant="secondary" onClick={() => void install()} disabled={installed || !prompt || busy}
        aria-label={installed ? "App installed" : "Download app"}
        className="h-9 w-auto gap-1 px-2 max-[350px]:h-8 max-[350px]:px-1.5 max-[350px]:text-[10px] max-[350px]:[&_svg]:hidden rounded-full bg-app-install font-bold uppercase tracking-normal text-app-install-foreground hover:bg-app-install/90 disabled:opacity-100 sm:h-8 sm:w-auto sm:px-3.5 sm:text-[12px] [&_svg]:size-5 sm:[&_svg]:size-3.5">
        <Download aria-hidden="true" strokeWidth={2} />
        <span className="inline">App</span>
      </Button>
    </span>
  );
}