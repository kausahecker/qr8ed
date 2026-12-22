"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { Home, Library, Compass, Users, Clock, Music, Play, Pause, SkipForward } from "lucide-react";
import { useYouTubePlayer } from "@/lib/youtube-player-context";
import { useMediaSSE } from "@/lib/use-media-sse";
import { slugify } from "@/lib/music-services";
import MobilePlayer from "@/components/mobile-player";

const tabs = [
  { href: "/", key: "home", icon: Home, label: "Home" },
  { href: "/library", key: "library", icon: Library, label: "Library" },
  { href: "/discover", key: "discover", icon: Compass, label: "Discover" },
  { href: "/friends", key: "friends", icon: Users, label: "Friends" },
  { href: "/history", key: "history", icon: Clock, label: "History" },
] as const;

export default function BottomNav() {
  const pathname = usePathname();
  const yt = useYouTubePlayer();
  const sse = useMediaSSE();
  const [playerOpen, setPlayerOpen] = useState(false);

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

  const progress = ytActive && yt.duration > 0 ? yt.position / yt.duration : 0;

  return (
    <>
      <MobilePlayer open={playerOpen} onClose={() => setPlayerOpen(false)} />

      <div className="fixed bottom-0 inset-x-0 z-40 sm:hidden safe-bottom">
        {/* Now-playing pill — tap opens full player */}
        {nowPlaying && (
          <div className="mx-2 mb-1.5">
            <button
              onClick={() => setPlayerOpen(true)}
              className="relative w-full flex items-center gap-3 rounded-2xl bg-surface/95 backdrop-blur-2xl ring-1 ring-white/[0.08] px-3 py-2.5 shadow-xl active:scale-[0.98] transition-transform overflow-hidden"
            >
              {/* Progress bar along bottom edge */}
              {ytActive && progress > 0 && (
                <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/[0.06]">
                  <div className="h-full bg-accent transition-[width] duration-1000 ease-linear" style={{ width: `${progress * 100}%` }} />
                </div>
              )}

              {nowPlaying.image ? (
                <img src={nowPlaying.image} alt="" className="h-10 w-10 rounded-lg object-cover ring-1 ring-white/10 shrink-0" />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/[0.06] ring-1 ring-white/10 shrink-0">
                  <Music className="h-4 w-4 text-muted" />
                </div>
              )}
              <div className="min-w-0 flex-1 text-left">
                <p className="text-[13px] font-semibold truncate leading-tight">{nowPlaying.name}</p>
                <p className="text-[11px] text-muted truncate leading-tight mt-0.5">{nowPlaying.artist}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {ytActive && (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        yt.playing ? yt.pause() : yt.resume();
                      }}
                      aria-label={yt.playing ? "Pause" : "Play"}
                      className="flex h-9 w-9 items-center justify-center rounded-full active:bg-white/10 transition-colors"
                    >
                      {yt.playing ? (
                        <Pause className="h-5 w-5 text-foreground" fill="currentColor" />
                      ) : (
                        <Play className="h-5 w-5 text-foreground ml-0.5" fill="currentColor" />
                      )}
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        yt.skipNext();
                      }}
                      aria-label="Next track"
                      className="flex h-9 w-9 items-center justify-center rounded-full active:bg-white/10 transition-colors"
                    >
                      <SkipForward className="h-4 w-4 text-foreground" fill="currentColor" />
                    </button>
                  </>
                )}
              </div>
            </button>
          </div>
        )}

        {/* Tab bar */}
        <nav className="flex items-center justify-around bg-surface/90 backdrop-blur-2xl border-t border-white/[0.06] px-2 pt-2 pb-2">
          {tabs.map((tab) => {
            const active = activeKey === tab.key;
            const Icon = tab.icon;
            return (
              <Link
                key={tab.key}
                href={tab.href}
                aria-label={tab.label}
                className={`flex flex-col items-center gap-1 min-w-[56px] py-1 rounded-xl transition-colors active:scale-95 ${
                  active ? "text-accent" : "text-muted active:text-foreground"
                }`}
              >
                <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.2 : 1.6} />
                <span className="text-[10px] font-medium leading-none">{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}
