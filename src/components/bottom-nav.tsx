"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { Home, Library, Compass, Users, Flame } from "lucide-react";

const tabs = [
  { href: "/", key: "home", icon: Home, label: "Home" },
  { href: "/library", key: "library", icon: Library, label: "Library" },
  { href: "/discover", key: "discover", icon: Compass, label: "Discover" },
  { href: "/critics", key: "critics", icon: Flame, label: "Critics" },
  { href: "/friends", key: "friends", icon: Users, label: "Friends" },
] as const;

export default function BottomNav() {
  const pathname = usePathname();

  const isPlaylistPage = pathname.startsWith("/playlist/");
  const activeKey =
    pathname === "/" ? "home"
    : pathname === "/library" || isPlaylistPage ? "library"
    : pathname === "/discover" ? "discover"
    : pathname === "/critics" ? "critics"
    : pathname === "/friends" ? "friends"
    : "";

  return (
    <div className="fixed bottom-0 inset-x-0 z-30 sm:hidden safe-bottom">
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
  );
}
