"use client";

import { useState } from "react";
import { MessageSquare, Trophy, Star } from "lucide-react";
import AppShell from "@/components/app-shell";
import ReviewsTab from "@/components/critics/reviews-tab";
import DiscussionsTab from "@/components/critics/discussions-tab";
import ArenaTab from "@/components/critics/arena-tab";

const TABS = [
  { key: "reviews", label: "Reviews", icon: Star },
  { key: "discussions", label: "Discussions", icon: MessageSquare },
  { key: "arena", label: "Arena", icon: Trophy },
] as const;

type Tab = (typeof TABS)[number]["key"];

export default function CriticsPage() {
  const [tab, setTab] = useState<Tab>("reviews");

  return (
    <AppShell>
      <div className="px-4 pt-6 pb-4 sm:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight">Critics</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Rate, review, discuss, and compete
          </p>
        </div>

        <div className="flex items-center gap-1 border-b border-white/[0.06] mb-6">
          {TABS.map((t) => {
            const active = tab === t.key;
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`
                  flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-all border-b-2 -mb-px
                  ${active
                    ? "border-accent text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-white/10"
                  }
                `}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === "reviews" && <ReviewsTab />}
        {tab === "discussions" && <DiscussionsTab />}
        {tab === "arena" && <ArenaTab />}
      </div>
    </AppShell>
  );
}
