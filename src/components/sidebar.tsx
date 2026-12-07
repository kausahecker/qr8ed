"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useState, useEffect } from "react";
import NowPlayingSidebar from "@/components/now-playing-bar";

type SidebarProps = {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  activeTab?: string;
};

export default function Sidebar({ sidebarOpen, setSidebarOpen, activeTab }: SidebarProps) {
  const pathname = usePathname();
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const check = () => setIsDesktop(!!window.deviceConnector);
    check();
    const t = setTimeout(check, 500);
    const t2 = setTimeout(check, 2000);
    return () => { clearTimeout(t); clearTimeout(t2); };
  }, []);
  const isPlaylistPage = pathname.startsWith("/playlist/");

  const currentTab = activeTab ?? (pathname === "/discover" ? "discover" : pathname === "/connections" ? "connections" : pathname === "/friends" ? "friends" : pathname === "/download" ? "download" : pathname === "/library" || isPlaylistPage ? "library" : pathname === "/" ? "home" : "");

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
          fixed inset-y-0 left-0 z-30 w-56 border-r border-border bg-background pt-14 transition-transform sm:static sm:z-auto sm:pt-0 sm:translate-x-0 flex flex-col shrink-0 overflow-hidden
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        <nav className="flex flex-col gap-1 p-3 flex-1">
          <Link
            href="/"
            className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${currentTab === "home" ? "bg-surface text-foreground" : "text-muted hover:bg-surface-hover hover:text-foreground"}`}
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
            </svg>
            Home
          </Link>

          <div>
            <div className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-foreground">
              <svg className="h-4 w-4 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
              </svg>
              Music
            </div>
            <div className="ml-4 flex flex-col gap-0.5">
              <Link
                href="/library"
                className={`flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm transition-colors ${currentTab === "library" ? "bg-surface text-foreground" : "text-muted hover:bg-surface-hover hover:text-foreground"}`}
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
                </svg>
                Library
              </Link>
              <Link
                href="/discover"
                className={`flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm transition-colors ${currentTab === "discover" ? "bg-surface text-foreground" : "text-muted hover:bg-surface-hover hover:text-foreground"}`}
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
                </svg>
                Discover
              </Link>
            </div>
          </div>

          <Link
            href="/friends"
            className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${currentTab === "friends" ? "bg-surface text-foreground" : "text-muted hover:bg-surface-hover hover:text-foreground"}`}
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
            </svg>
            Friends
          </Link>

          <Link
            href="/connections"
            className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${currentTab === "connections" ? "bg-surface text-foreground" : "text-muted hover:bg-surface-hover hover:text-foreground"}`}
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m9.86-9.86a4.5 4.5 0 00-6.364 6.364l4.5 4.5a4.5 4.5 0 006.364-6.364l-1.757-1.757" />
            </svg>
            Connections
          </Link>

          {isDesktop ? (
            <button
              onClick={() => window.open(window.location.href, "_blank")}
              className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors text-muted hover:bg-surface-hover hover:text-foreground w-full text-left"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
              </svg>
              Open in Browser
            </button>
          ) : (
            <Link
              href="/download"
              className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${currentTab === "download" ? "bg-surface text-foreground" : "text-muted hover:bg-surface-hover hover:text-foreground"}`}
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
              </svg>
              Get the App
            </Link>
          )}
        </nav>
        <NowPlayingSidebar />
      </aside>
    </>
  );
}
