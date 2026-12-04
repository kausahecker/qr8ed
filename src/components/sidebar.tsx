"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";

type NowPlaying =
  | { playing: false }
  | { playing: true; name: string; artist: string; album: string; image?: string; progress_ms: number; duration_ms: number; url?: string; context?: { type: string; name?: string; id?: string; url?: string } };

type SidebarProps = {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  activeTab?: string;
  setActiveTab?: (tab: string) => void;
  nowPlaying?: NowPlaying | null;
};

export default function Sidebar({ sidebarOpen, setSidebarOpen, activeTab, setActiveTab, nowPlaying }: SidebarProps) {
  const pathname = usePathname();
  const isPlaylistPage = pathname.startsWith("/playlist/");

  const currentTab = activeTab ?? (isPlaylistPage ? "" : "library");

  return (
    <>
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 sm:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-30 w-56 border-r border-border bg-background pt-14 transition-transform sm:static sm:z-auto sm:pt-0 sm:translate-x-0
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        <nav className="flex flex-col gap-1 p-3">
          <div>
            <div className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-foreground">
              <svg className="h-4 w-4 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
              </svg>
              Music
            </div>
            <div className="ml-4 flex flex-col gap-0.5">
              {setActiveTab ? (
                <button
                  onClick={() => setActiveTab("library")}
                  className={`flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm transition-colors ${currentTab === "library" ? "bg-surface text-foreground" : "text-muted hover:bg-surface-hover hover:text-foreground"}`}
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
                  </svg>
                  Library
                </button>
              ) : (
                <Link
                  href="/"
                  className={`flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm transition-colors ${!isPlaylistPage ? "bg-surface text-foreground" : "text-muted hover:bg-surface-hover hover:text-foreground"}`}
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
                  </svg>
                  Library
                </Link>
              )}
              {setActiveTab ? (
                <button
                  onClick={() => setActiveTab("discover")}
                  className={`flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm transition-colors ${currentTab === "discover" ? "bg-surface text-foreground" : "text-muted hover:bg-surface-hover hover:text-foreground"}`}
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
                  </svg>
                  Discover
                </button>
              ) : (
                <Link
                  href="/?tab=discover"
                  className="flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm text-muted transition-colors hover:bg-surface-hover hover:text-foreground"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
                  </svg>
                  Discover
                </Link>
              )}
            </div>
          </div>

          {setActiveTab ? (
            <button
              onClick={() => setActiveTab("connections")}
              className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${currentTab === "connections" ? "bg-surface text-foreground" : "text-muted hover:bg-surface-hover hover:text-foreground"}`}
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m9.86-9.86a4.5 4.5 0 00-6.364 6.364l4.5 4.5a4.5 4.5 0 006.364-6.364l-1.757-1.757" />
              </svg>
              Connections
            </button>
          ) : (
            <Link
              href="/?tab=connections"
              className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-surface-hover hover:text-foreground"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m9.86-9.86a4.5 4.5 0 00-6.364 6.364l4.5 4.5a4.5 4.5 0 006.364-6.364l-1.757-1.757" />
              </svg>
              Connections
            </Link>
          )}
        </nav>

        {nowPlaying?.playing && (
          <div className="absolute bottom-0 left-0 right-0 border-t border-border p-3">
            <a
              href={nowPlaying.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-surface-hover"
            >
              {nowPlaying.image && (
                <img src={nowPlaying.image} alt="" className="h-10 w-10 rounded" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold">{nowPlaying.name}</p>
                <p className="truncate text-xs text-muted">{nowPlaying.artist}</p>
                {nowPlaying.context?.name && (
                  <p className="truncate text-xs text-muted/70">
                    {"Playing from "}
                    {nowPlaying.context.type === "playlist" && nowPlaying.context.id ? (
                      <Link href={`/playlist/${nowPlaying.context.id}`} onClick={(e) => e.stopPropagation()} className="text-accent hover:underline">{nowPlaying.context.name}</Link>
                    ) : (
                      <span className="text-accent">{nowPlaying.context.name}</span>
                    )}
                  </p>
                )}
                <div className="mt-1 h-0.5 w-full overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full rounded-full bg-[#1DB954]"
                    style={{ width: `${(nowPlaying.progress_ms / nowPlaying.duration_ms) * 100}%` }}
                  />
                </div>
              </div>
            </a>
          </div>
        )}
      </aside>
    </>
  );
}
