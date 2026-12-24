"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { Headphones, Compass, Users } from "lucide-react";

const tabs = [
  { href: "/", key: "listen", icon: Headphones, label: "Listen" },
  { href: "/explore", key: "explore", icon: Compass, label: "Explore" },
  { href: "/community", key: "community", icon: Users, label: "Community" },
] as const;

export default function BottomNav() {
  const pathname = usePathname();

  const isPlaylistPage = pathname.startsWith("/playlist/");
  const activeKey =
    pathname === "/" ? "listen"
    : pathname === "/explore" || pathname === "/library" || isPlaylistPage ? "explore"
    : pathname === "/community" || pathname === "/friends" || pathname === "/critics" ? "community"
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
