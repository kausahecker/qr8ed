"use client";

import { useSession, signOut } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, LogOut } from "lucide-react";
import Sidebar from "@/components/sidebar";
import BottomNav from "@/components/bottom-nav";
import NowPlayingBar from "@/components/now-playing-bar";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (status !== "loading" && !session) {
      router.replace("/login");
    }
  }, [status, session, router]);

  if (status === "loading" || !session) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-accent" />
      </div>
    );
  }

  const isPlaylistPage = pathname.startsWith("/playlist/");
  const activeTab =
    pathname === "/" ? "home"
    : pathname === "/discover" ? "discover"
    : pathname === "/connections" ? "connections"
    : pathname === "/friends" ? "friends"
    : pathname === "/history" ? "history"
    : pathname === "/download" ? "download"
    : pathname === "/library" || isPlaylistPage ? "library"
    : "";

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <header className="flex items-center justify-between px-4 py-2.5 sm:px-6 sm:py-3 shrink-0 bg-background/90 backdrop-blur-2xl border-b border-white/[0.06] z-10 safe-top">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label="Main menu"
            className="rounded-xl p-2.5 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground active:scale-95 sm:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <img src="/icon.svg" alt="" className="h-6 w-6 rounded-md sm:hidden" />
            <h1 className="text-lg font-bold tracking-tight sm:text-xl">qr8ed</h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/user/${session.user?.id}`} className="flex items-center gap-2.5 rounded-xl px-1.5 py-1 -mx-1.5 transition-colors hover:bg-surface-hover active:scale-95">
            {session.user?.image && (
              <img
                src={session.user.image}
                alt=""
                className="h-8 w-8 rounded-full ring-1 ring-white/10"
                referrerPolicy="no-referrer"
              />
            )}
            <span className="hidden text-sm font-medium text-foreground sm:block">
              {session.user?.name}
            </span>
          </Link>
          <button
            onClick={() => signOut()}
            className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground active:scale-95"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
          activeTab={activeTab}
        />

        <main className="flex-1 overflow-y-auto pb-40 sm:pb-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]">
          {children}
        </main>
      </div>

      <NowPlayingBar mode="mobile" />
      <BottomNav />
    </div>
  );
}
