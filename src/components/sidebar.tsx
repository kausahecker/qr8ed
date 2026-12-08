"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useState, useEffect } from "react";
import { Home, Music, Library, Compass, Users, MessageCircle, Link2, Download, ExternalLink, ChevronDown, Bluetooth } from "lucide-react";
import NowPlayingSidebar from "@/components/now-playing-bar";

type SidebarProps = {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  activeTab?: string;
};

export default function Sidebar({ sidebarOpen, setSidebarOpen, activeTab }: SidebarProps) {
  const pathname = usePathname();
  const [isDesktop, setIsDesktop] = useState(false);
  const [musicOpen, setMusicOpen] = useState(true);

  useEffect(() => {
    const check = () => setIsDesktop(!!window.deviceConnector);
    check();
    const t = setTimeout(check, 500);
    const t2 = setTimeout(check, 2000);
    return () => { clearTimeout(t); clearTimeout(t2); };
  }, []);
  const isPlaylistPage = pathname.startsWith("/playlist/");

  const currentTab = activeTab ?? (pathname === "/discover" ? "discover" : pathname === "/connections" ? "connections" : pathname === "/friends" ? "friends" : pathname === "/chat" ? "chat" : pathname === "/devices" ? "devices" : pathname === "/download" ? "download" : pathname === "/library" || isPlaylistPage ? "library" : pathname === "/" ? "home" : "");

  const navItem = (href: string, tab: string, icon: React.ReactNode, label: string, sub?: boolean) => {
    const active = currentTab === tab;
    return (
      <Link
        href={href}
        className={`
          relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-all duration-150
          ${sub ? "py-2 text-[13px]" : ""}
          ${active
            ? "bg-accent/[0.12] text-foreground before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-5 before:w-[2px] before:rounded-r before:bg-accent"
            : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground"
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
          fixed inset-y-0 left-0 z-30 w-[220px] bg-surface/80 backdrop-blur-xl border-r border-border pt-14 transition-transform sm:static sm:z-auto sm:pt-0 sm:translate-x-0 flex flex-col shrink-0 overflow-hidden
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        <div className="px-5 pt-5 pb-2">
          <span className="text-base font-bold tracking-tight text-foreground">qr8ed</span>
          <span className="ml-1 text-[10px] font-medium text-accent uppercase tracking-widest">beta</span>
        </div>

        <nav className="flex flex-col gap-0.5 px-3 pt-2 flex-1">
          {navItem("/", "home", <Home className="h-4 w-4 shrink-0" />, "Home")}

          <button
            onClick={() => setMusicOpen(!musicOpen)}
            className="mt-2 mb-0.5 px-3 w-full flex items-center justify-between group cursor-pointer"
          >
            <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted group-hover:text-muted-foreground transition-colors">
              <Music className="h-3.5 w-3.5" />
              Music
            </span>
            <ChevronDown className={`h-3 w-3 text-muted group-hover:text-muted-foreground transition-all duration-200 ${musicOpen ? "" : "-rotate-90"}`} />
          </button>
          <div className={`grid transition-all duration-200 ${musicOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
            <div className="overflow-hidden">
              <div className="relative ml-2 pl-3 flex flex-col gap-0.5 before:absolute before:left-[7px] before:top-0 before:bottom-0 before:w-px before:bg-border">
                {navItem("/library", "library", <Library className="h-4 w-4 shrink-0" />, "Library", true)}
                {navItem("/discover", "discover", <Compass className="h-4 w-4 shrink-0" />, "Discover", true)}
              </div>
            </div>
          </div>

          <div className="mt-2" />
          {navItem("/friends", "friends", <Users className="h-4 w-4 shrink-0" />, "Friends")}
          {navItem("/chat", "chat", <MessageCircle className="h-4 w-4 shrink-0" />, "Chat")}
          {navItem("/connections", "connections", <Link2 className="h-4 w-4 shrink-0" />, "Connections")}
          {navItem("/devices", "devices", <Bluetooth className="h-4 w-4 shrink-0" />, "Devices")}

          {isDesktop ? (
            <button
              onClick={() => window.open(window.location.href, "_blank")}
              className="relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-all duration-150 text-muted-foreground hover:bg-white/[0.04] hover:text-foreground w-full text-left"
            >
              <ExternalLink className="h-4 w-4 shrink-0" />
              Open in Browser
            </button>
          ) : (
            navItem("/download", "download", <Download className="h-4 w-4 shrink-0" />, "Get the App")
          )}
        </nav>
        <NowPlayingSidebar />
      </aside>
    </>
  );
}
