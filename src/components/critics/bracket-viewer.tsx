"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Trophy, MessageSquare, Bookmark } from "lucide-react";
import { toast } from "sonner";
import ThreadPanel from "./thread-panel";

type Matchup = {
  id: string;
  round: number;
  position: number;
  entity1Id: string | null;
  entity1Name: string | null;
  entity1Image: string | null;
  entity2Id: string | null;
  entity2Name: string | null;
  entity2Image: string | null;
  winnerId: string | null;
  entity1Votes: number;
  entity2Votes: number;
  userVote: string | null;
};

type BracketData = {
  id: string;
  user: { id: string; name: string | null; image: string | null };
  title: string;
  description: string | null;
  entityType: string;
  size: number;
  status: string;
  createdAt: string;
  rounds: Record<string, Matchup[]>;
};

type Props = {
  bracketId: string;
  onClose: () => void;
};

export default function BracketViewer({ bracketId, onClose }: Props) {
  const [data, setData] = useState<BracketData | null>(null);
  const [loading, setLoading] = useState(true);
  const [voting, setVoting] = useState<string | null>(null);
  const [showThread, setShowThread] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchBracket = useCallback(async () => {
    try {
      const res = await fetch(`/api/critics/brackets/${bracketId}`);
      if (!res.ok) throw new Error();
      const d = await res.json();
      setData(d);
    } catch {
      toast.error("Failed to load bracket");
      onClose();
    } finally {
      setLoading(false);
    }
  }, [bracketId, onClose]);

  useEffect(() => { fetchBracket(); }, [fetchBracket]);

  const vote = async (matchupId: string, entityId: string) => {
    setVoting(matchupId);
    try {
      const res = await fetch(`/api/critics/brackets/${bracketId}/vote`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matchupId, entityId }),
      });
      if (!res.ok) throw new Error();
      fetchBracket();
    } catch {
      toast.error("Failed to vote");
    } finally {
      setVoting(null);
    }
  };

  const saveTolibrary = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "comparison",
          entityId: bracketId,
          name: data?.title,
          slug: bracketId,
        }),
      });
      if (!res.ok) throw new Error();
      toast.success("Saved to library");
    } catch {
      toast.error("Failed to save");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-accent" />
      </div>
    );
  }

  const roundCount = Object.keys(data.rounds).length;
  const roundLabels = (round: number) => {
    if (round === roundCount - 1) return "Final";
    if (round === roundCount - 2) return "Semifinals";
    if (round === roundCount - 3) return "Quarterfinals";
    return `Round ${round + 1}`;
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <button onClick={onClose} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" />
          Back to brackets
        </button>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowThread(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground bg-white/[0.04] hover:bg-white/[0.06] transition-colors"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Discuss
          </button>
          <button
            onClick={saveTolibrary}
            disabled={saving}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground bg-white/[0.04] hover:bg-white/[0.06] transition-colors"
          >
            <Bookmark className="h-3.5 w-3.5" />
            Save
          </button>
        </div>
      </div>

      <div className="mb-5">
        <div className="flex items-center gap-2 mb-1">
          <h2 className="text-lg font-bold">{data.title}</h2>
          <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
            data.status === "completed" ? "bg-emerald-400/10 text-emerald-400" : "bg-amber-400/10 text-amber-400"
          }`}>
            {data.status === "completed" ? "Completed" : "Voting"}
          </span>
        </div>
        {data.description && <p className="text-sm text-muted-foreground">{data.description}</p>}
        <div className="flex items-center gap-2 mt-1.5">
          {data.user.image && <img src={data.user.image} alt="" className="h-5 w-5 rounded-full ring-1 ring-white/10" referrerPolicy="no-referrer" />}
          <span className="text-xs text-muted-foreground">{data.user.name ?? "Anonymous"}</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-4">
        <div className="flex gap-6 min-w-max">
          {Array.from({ length: roundCount }).map((_, round) => {
            const matchups = data.rounds[round] ?? [];
            return (
              <div key={round} className="flex flex-col gap-2 min-w-[200px]">
                <h3 className="text-xs font-medium text-muted-foreground/60 uppercase tracking-wider mb-2 text-center">
                  {roundLabels(round)}
                </h3>
                <div className="flex flex-col justify-around flex-1 gap-3">
                  {matchups.map(matchup => {
                    const isActive = matchup.entity1Id && matchup.entity2Id && !matchup.winnerId;
                    return (
                      <div key={matchup.id} className="rounded-xl border border-white/[0.06] overflow-hidden bg-white/[0.01]">
                        {[1, 2].map(slot => {
                          const eId = slot === 1 ? matchup.entity1Id : matchup.entity2Id;
                          const eName = slot === 1 ? matchup.entity1Name : matchup.entity2Name;
                          const eImage = slot === 1 ? matchup.entity1Image : matchup.entity2Image;
                          const eVotes = slot === 1 ? matchup.entity1Votes : matchup.entity2Votes;
                          const totalVotes = matchup.entity1Votes + matchup.entity2Votes;
                          const pct = totalVotes > 0 ? Math.round((eVotes / totalVotes) * 100) : 0;
                          const isWinner = eId === matchup.winnerId;
                          const isUserVote = eId === matchup.userVote;

                          return (
                            <button
                              key={slot}
                              onClick={() => eId && isActive && vote(matchup.id, eId)}
                              disabled={!isActive || voting === matchup.id || !eId}
                              className={`
                                relative flex items-center gap-2.5 w-full px-3 py-2.5 text-left transition-all
                                ${slot === 1 ? "border-b border-white/[0.04]" : ""}
                                ${isWinner ? "bg-accent/[0.08]" : ""}
                                ${isUserVote ? "ring-1 ring-inset ring-accent/30" : ""}
                                ${isActive && eId ? "hover:bg-white/[0.04] cursor-pointer" : "cursor-default"}
                                disabled:opacity-60
                              `}
                            >
                              {totalVotes > 0 && (
                                <div
                                  className={`absolute inset-y-0 left-0 ${isWinner ? "bg-accent/[0.06]" : "bg-white/[0.02]"}`}
                                  style={{ width: `${pct}%` }}
                                />
                              )}
                              <div className="relative flex items-center gap-2.5 flex-1 min-w-0">
                                {eImage ? (
                                  <img src={eImage} alt="" className={`h-8 w-8 rounded object-cover ring-1 ${isWinner ? "ring-accent/40" : "ring-white/10"}`} />
                                ) : eId ? (
                                  <div className="h-8 w-8 rounded bg-white/[0.04]" />
                                ) : (
                                  <div className="h-8 w-8 rounded bg-white/[0.02] flex items-center justify-center">
                                    <span className="text-[10px] text-muted-foreground/20">TBD</span>
                                  </div>
                                )}
                                <span className={`text-xs font-medium truncate ${isWinner ? "text-accent" : ""}`}>
                                  {eName ?? "TBD"}
                                </span>
                              </div>
                              {totalVotes > 0 && (
                                <span className="relative text-[10px] text-muted-foreground/50 tabular-nums shrink-0">
                                  {pct}%
                                </span>
                              )}
                              {isWinner && (
                                <Trophy className="relative h-3 w-3 text-accent shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {showThread && (
        <ThreadPanel
          parentType="bracket"
          parentId={bracketId}
          parentTitle={data.title}
          onClose={() => setShowThread(false)}
        />
      )}
    </div>
  );
}
