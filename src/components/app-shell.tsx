"use client";

import { useSession, signOut } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, LogOut } from "lucide-react";
import Sidebar from "@/components/sidebar";
import BottomNav from "@/components/bottom-nav";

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
      <header className="flex items-center justify-between px-4 py-3 sm:px-6 shrink-0 bg-background/80 backdrop-blur-xl border-b border-border/40 z-10">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label="Main menu"
            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground sm:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <img src="/icon.svg" alt="" className="h-6 w-6 rounded-md sm:hidden" />
            <h1 className="text-lg font-bold tracking-tight sm:text-xl">qr8ed</h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link href={`/user/${session.user?.id}`} className="flex items-center gap-2.5 rounded-lg px-1.5 py-1 -mx-1.5 transition-colors hover:bg-surface-hover">
            {session.user?.image && (
              <img
                src={session.user.image}
                alt=""
                className="h-8 w-8 rounded-full ring-1 ring-border"
                referrerPolicy="no-referrer"
              />
            )}
            <span className="hidden text-sm font-medium text-foreground sm:block">
              {session.user?.name}
            </span>
          </Link>
          <button
            onClick={() => signOut()}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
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

        <main className="flex-1 overflow-y-auto pb-16 sm:pb-0 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]">
          {children}
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
