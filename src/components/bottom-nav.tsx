"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { Home, Library, Compass, Clock, Music, Play, Pause } from "lucide-react";
import { useYouTubePlayer } from "@/lib/youtube-player-context";
import { useMediaSSE } from "@/lib/use-media-sse";
import { slugify } from "@/lib/music-services";

const tabs = [
  { href: "/", key: "home", icon: Home, label: "Home" },
  { href: "/library", key: "library", icon: Library, label: "Library" },
  { href: "/discover", key: "discover", icon: Compass, label: "Discover" },
  { href: "/history", key: "history", icon: Clock, label: "History" },
] as const;

export default function BottomNav() {
  const pathname = usePathname();
  const yt = useYouTubePlayer();
  const sse = useMediaSSE();

  const isPlaylistPage = pathname.startsWith("/playlist/");
  const activeKey =
    pathname === "/" ? "home"
    : pathname === "/library" || isPlaylistPage ? "library"
    : pathname === "/discover" ? "discover"
    : pathname === "/friends" ? "friends"
    : pathname === "/history" ? "history"
    : "";

  const ytActive = yt.active && yt.track;
  const sseActive = !ytActive && sse?.track && sse.playbackStatus === "playing";

  const nowPlaying = ytActive
    ? { name: yt.track!.name, artist: yt.track!.artistName, image: yt.track!.image, slug: yt.track!.slug, isYt: true, playing: yt.playing }
    : sseActive
    ? { name: sse!.track!, artist: sse!.artist ?? "", image: sse!.image, slug: slugify(`${sse!.artist}-${sse!.track}`), isYt: false, playing: sse!.playbackStatus === "playing" }
    : null;

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 sm:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
      {/* Now-playing pill */}
      {nowPlaying && (
        <div className="mx-3 mb-1">
          <Link
            href={`/track/${nowPlaying.slug}?track=${encodeURIComponent(nowPlaying.name)}&artist=${encodeURIComponent(nowPlaying.artist)}`}
            className="flex items-center gap-2.5 rounded-xl bg-surface/90 backdrop-blur-xl ring-1 ring-border/60 px-3 py-2 shadow-lg"
          >
            {nowPlaying.image ? (
              <img src={nowPlaying.image} alt="" className="h-8 w-8 rounded-md object-cover ring-1 ring-border/40 shrink-0" />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-surface-hover ring-1 ring-border/40 shrink-0">
                <Music className="h-3.5 w-3.5 text-muted" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium truncate">{nowPlaying.name}</p>
              <p className="text-[10px] text-muted-foreground truncate">{nowPlaying.artist}</p>
            </div>
            <span className={`flex h-1.5 w-1.5 rounded-full shrink-0 ${nowPlaying.isYt ? "bg-[#FF0000]" : "bg-[#1DB954]"} ${nowPlaying.playing ? "animate-pulse" : ""}`} />
            {ytActive && (
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  yt.playing ? yt.pause() : yt.resume();
                }}
                aria-label={yt.playing ? "Pause" : "Play"}
                className="shrink-0 flex h-7 w-7 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition-colors"
              >
                {yt.playing ? (
                  <Pause className="h-3 w-3 text-foreground" fill="currentColor" />
                ) : (
                  <Play className="h-3 w-3 text-foreground ml-0.5" fill="currentColor" />
                )}
              </button>
            )}
          </Link>
        </div>
      )}

      {/* Tab bar */}
      <nav className="flex items-center justify-around bg-surface/80 backdrop-blur-xl border-t border-border/60 px-2 pt-1.5 pb-2">
        {tabs.map((tab) => {
          const active = activeKey === tab.key;
          const Icon = tab.icon;
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-label={tab.label}
              className={`flex flex-col items-center gap-0.5 px-4 py-1 rounded-lg transition-colors ${
                active ? "text-accent" : "text-muted-foreground active:text-foreground"
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} />
              <span className="text-[10px] font-medium">{tab.label}</span>
              {active && <span className="h-[3px] w-5 rounded-full bg-accent" />}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
