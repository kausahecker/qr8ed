"use client";

import { useState } from "react";
import { Trophy, LayoutGrid } from "lucide-react";
import TierListSection from "./tier-list-section";
import BracketSection from "./bracket-section";

export default function ArenaTab() {
  const [sub, setSub] = useState<"tier-lists" | "brackets">("tier-lists");

  return (
    <div>
      <div className="flex items-center gap-1.5 mb-5">
        <button
          onClick={() => setSub("tier-lists")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            sub === "tier-lists" ? "bg-accent/15 text-accent" : "bg-white/[0.04] text-muted-foreground hover:text-foreground"
          }`}
        >
          <LayoutGrid className="h-4 w-4" />
          Tier Lists
        </button>
        <button
          onClick={() => setSub("brackets")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            sub === "brackets" ? "bg-accent/15 text-accent" : "bg-white/[0.04] text-muted-foreground hover:text-foreground"
          }`}
        >
          <Trophy className="h-4 w-4" />
          Brackets
        </button>
      </div>

      {sub === "tier-lists" ? <TierListSection /> : <BracketSection />}
    </div>
  );
}
