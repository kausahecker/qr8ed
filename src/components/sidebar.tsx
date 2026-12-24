"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useState, useEffect } from "react";
import { Home, Library, Compass, Users, Link2, Download, ExternalLink, Clock, Flame } from "lucide-react";

type SidebarProps = {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  activeTab?: string;
};

export default function Sidebar({ sidebarOpen, setSidebarOpen, activeTab }: SidebarProps) {
  const pathname = usePathname();
  const [isWindows, setIsWindows] = useState(false);

  useEffect(() => {
    const check = () => setIsWindows(!!window.deviceConnector);
    check();
    const t = setTimeout(check, 500);
    const t2 = setTimeout(check, 2000);
    return () => { clearTimeout(t); clearTimeout(t2); };
  }, []);
  const isPlaylistPage = pathname.startsWith("/playlist/");

  const currentTab = activeTab ?? (pathname === "/discover" ? "discover" : pathname === "/connections" ? "connections" : pathname === "/friends" ? "friends" : pathname === "/history" ? "history" : pathname === "/download" ? "download" : pathname === "/critics" ? "critics" : pathname === "/library" || isPlaylistPage ? "library" : pathname === "/" ? "home" : "");

  const navItem = (href: string, tab: string, icon: React.ReactNode, label: string, sub?: boolean) => {
    const active = currentTab === tab;
    return (
      <Link
        href={href}
        className={`
          relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-all duration-150
          ${sub ? "py-2 text-[13px]" : ""}
          ${active
            ? "bg-accent/[0.12] text-foreground before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-5 before:w-[3px] before:rounded-r before:bg-accent"
            : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground active:bg-white/[0.04] active:text-foreground"
          }
        `}
      >
        {icon}
        {label}
      </Link>
    );
  };

  return (
    <>
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/60 backdrop-blur-sm sm:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-30 w-[220px] bg-surface/80 backdrop-blur-2xl border-r border-white/[0.06] pt-14 transition-transform sm:static sm:z-auto sm:pt-0 sm:translate-x-0 flex flex-col shrink-0
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        <div className="px-5 pt-5 pb-2 flex items-center gap-2.5">
          <img src="/icon.svg" alt="" className="h-7 w-7 rounded-md" />
          <div>
            <span className="text-base font-bold tracking-tight text-foreground">qr8ed</span>
            <span className="ml-1 text-[10px] font-medium text-accent uppercase tracking-widest">beta</span>
          </div>
        </div>

        <nav className="flex flex-col gap-0.5 px-3 pt-2 flex-1">
          {navItem("/", "home", <Home className="h-4 w-4 shrink-0" />, "Home")}
          {navItem("/library", "library", <Library className="h-4 w-4 shrink-0" />, "Library")}
          {navItem("/discover", "discover", <Compass className="h-4 w-4 shrink-0" />, "Discover")}
          {navItem("/friends", "friends", <Users className="h-4 w-4 shrink-0" />, "Friends")}
          {navItem("/history", "history", <Clock className="h-4 w-4 shrink-0" />, "History")}
          {navItem("/critics", "critics", <Flame className="h-4 w-4 shrink-0" />, "Critics")}
          {navItem("/connections", "connections", <Link2 className="h-4 w-4 shrink-0" />, "Connections")}

          {isWindows ? (
            <button
              onClick={() => window.open(window.location.href, "_blank")}
              aria-label="Open in browser"
              className="relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-all duration-150 text-muted-foreground hover:bg-white/[0.04] hover:text-foreground active:bg-white/[0.04] active:text-foreground w-full text-left press"
            >
              <ExternalLink className="h-4 w-4 shrink-0" />
              Open in Browser
            </button>
          ) : (
            navItem("/download", "download", <Download className="h-4 w-4 shrink-0" />, "Get the App")
          )}
        </nav>
      </aside>
    </>
  );
}
