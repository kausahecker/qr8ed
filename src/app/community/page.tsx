"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Users, MessageCircle, Star, MessageSquare, Trophy } from "lucide-react";
import AppShell from "@/components/app-shell";
import { FriendsContent } from "@/app/friends/page";
import ReviewsTab from "@/components/critics/reviews-tab";
import DiscussionsTab from "@/components/critics/discussions-tab";
import ArenaTab from "@/components/critics/arena-tab";

const TABS = [
  { key: "social", label: "Social", icon: Users },
  { key: "reviews", label: "Reviews", icon: Star },
  { key: "discussions", label: "Discussions", icon: MessageSquare },
  { key: "arena", label: "Arena", icon: Trophy },
] as const;

type Tab = (typeof TABS)[number]["key"];

export default function CommunityPage() {
  return <Suspense><CommunityContent /></Suspense>;
}

function CommunityContent() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as Tab) || "social";
  const [tab, setTab] = useState<Tab>(TABS.some(t => t.key === initialTab) ? initialTab : "social");

  return (
    <AppShell>
      {/* Tab bar */}
      <div className="px-4 pt-4 sm:px-8">
        <div className="flex items-center gap-1 border-b border-white/[0.06] overflow-x-auto scrollbar-hide">
          {TABS.map((t) => {
            const active = tab === t.key;
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-all border-b-2 -mb-px whitespace-nowrap ${
                  active
                    ? "border-accent text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-white/10"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab content */}
      {tab === "social" && <FriendsContent />}
      {tab === "reviews" && <div className="px-4 pt-4 sm:px-8"><ReviewsTab /></div>}
      {tab === "discussions" && <div className="px-4 pt-4 sm:px-8"><DiscussionsTab /></div>}
      {tab === "arena" && <div className="px-4 pt-4 sm:px-8"><ArenaTab /></div>}
    </AppShell>
  );
}
