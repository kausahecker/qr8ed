"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Swords, Search, X, MessageSquare, LayoutGrid, Trophy, ChevronDown, Users } from "lucide-react";
import { toast } from "sonner";
import TierListEditor from "./tier-list-editor";
import BracketEditor from "./bracket-editor";
import BracketViewer from "./bracket-viewer";
import ThreadPanel from "./thread-panel";

type Comparison = {
  id: string;
  format: "tier-list" | "bracket";
  user: { id: string; name: string | null; image: string | null };
  title: string;
  description: string | null;
  entityType: string;
  isPublic: boolean;
  createdAt: string;
  // tier-list specific
  previewImages?: string[];
  itemCount?: number;
  playCount?: number;
  threadCount?: number;
  // bracket specific
  size?: number;
  status?: string;
  matchupCount?: number;
};

export default function ArenaTab() {
  const [comparisons, setComparisons] = useState<Comparison[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [createMenu, setCreateMenu] = useState(false);
  const [showTierListEditor, setShowTierListEditor] = useState(false);
  const [showBracketEditor, setShowBracketEditor] = useState(false);
  const [viewingTierList, setViewingTierList] = useState<string | null>(null);
  const [viewingBracket, setViewingBracket] = useState<string | null>(null);
  const [threadTarget, setThreadTarget] = useState<{ type: "tierList" | "bracket"; id: string; title?: string } | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [tlRes, brRes] = await Promise.all([
        fetch("/api/critics/tier-lists?limit=50"),
        fetch("/api/critics/brackets?limit=50"),
      ]);
      const tlData = tlRes.ok ? await tlRes.json() : { tierLists: [] };
      const brData = brRes.ok ? await brRes.json() : { brackets: [] };

      const merged: Comparison[] = [
        ...tlData.tierLists.map((tl: any) => ({
          id: tl.id,
          format: "tier-list" as const,
          user: tl.user,
          title: tl.title,
          description: tl.description,
          entityType: tl.entityType,
          isPublic: tl.isPublic,
          createdAt: tl.createdAt,
          previewImages: tl.previewImages,
          itemCount: tl._count?.items ?? 0,
          playCount: tl.playCount ?? 0,
          threadCount: tl._count?.threads ?? 0,
        })),
        ...brData.brackets.map((br: any) => ({
          id: br.id,
          format: "bracket" as const,
          user: br.user,
          title: br.title,
          description: br.description,
          entityType: br.entityType,
          isPublic: br.isPublic,
          createdAt: br.createdAt,
          size: br.size,
          status: br.status,
          matchupCount: br._count?.matchups ?? 0,
          threadCount: br._count?.threads ?? 0,
        })),
      ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      setComparisons(merged);
    } catch {
      toast.error("Failed to load comparisons");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const filtered = search
    ? comparisons.filter(c =>
        c.title.toLowerCase().includes(search.toLowerCase()) ||
        c.user.name?.toLowerCase().includes(search.toLowerCase())
      )
    : comparisons;

  if (showTierListEditor || viewingTierList) {
    return (
      <TierListEditor
        tierListId={viewingTierList}
        onClose={() => { setShowTierListEditor(false); setViewingTierList(null); }}
        onSaved={() => { setShowTierListEditor(false); setViewingTierList(null); fetchAll(); }}
      />
    );
  }

  if (showBracketEditor) {
    return (
      <BracketEditor
        onClose={() => setShowBracketEditor(false)}
        onSaved={() => { setShowBracketEditor(false); fetchAll(); }}
      />
    );
  }

  if (viewingBracket) {
    return (
      <BracketViewer
        bracketId={viewingBracket}
        onClose={() => setViewingBracket(null)}
      />
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search comparisons..."
            className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] pl-9 pr-8 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-accent/50"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="relative">
          <button
            onClick={() => setCreateMenu(!createMenu)}
            className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent/90 active:scale-95"
          >
            <Plus className="h-4 w-4" />
            Create
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
          {createMenu && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setCreateMenu(false)} />
              <div className="absolute right-0 top-full mt-1 z-50 w-48 rounded-lg border border-white/[0.08] bg-[#141414] shadow-xl overflow-hidden">
                <button
                  onClick={() => { setCreateMenu(false); setShowTierListEditor(true); }}
                  className="flex items-center gap-3 w-full px-4 py-3 text-sm text-foreground hover:bg-white/[0.06] transition-colors"
                >
                  <LayoutGrid className="h-4 w-4 text-amber-400" />
                  Tier List
                </button>
                <button
                  onClick={() => { setCreateMenu(false); setShowBracketEditor(true); }}
                  className="flex items-center gap-3 w-full px-4 py-3 text-sm text-foreground hover:bg-white/[0.06] transition-colors"
                >
                  <Trophy className="h-4 w-4 text-amber-400" />
                  Bracket
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-accent" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <Swords className="h-10 w-10 text-muted-foreground/20 mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">
            {search ? "No comparisons match your search" : "No comparisons yet. Create a tier list or bracket!"}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filtered.map(c => (
            <button
              key={`${c.format}-${c.id}`}
              onClick={() => c.format === "tier-list" ? setViewingTierList(c.id) : setViewingBracket(c.id)}
              className="flex flex-col p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] hover:bg-white/[0.04] transition-colors text-left"
            >
              <div className="flex items-center gap-2 mb-2">
                <span className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium ${
                  c.format === "tier-list"
                    ? "bg-amber-400/10 text-amber-400"
                    : "bg-violet-400/10 text-violet-400"
                }`}>
                  {c.format === "tier-list"
                    ? <><LayoutGrid className="h-2.5 w-2.5" /> Tier List</>
                    : <><Trophy className="h-2.5 w-2.5" /> Bracket</>
                  }
                </span>
                {c.format === "bracket" && c.status && (
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                    c.status === "completed" ? "bg-emerald-400/10 text-emerald-400" : "bg-white/[0.06] text-muted-foreground"
                  }`}>
                    {c.status === "completed" ? "Completed" : "Voting"}
                  </span>
                )}
                {c.format === "bracket" && c.size && (
                  <span className="text-xs text-muted-foreground/40">{c.size} participants</span>
                )}
              </div>

              {c.format === "tier-list" && c.previewImages && c.previewImages.length > 0 && (
                <div className="flex gap-1 mb-2">
                  {c.previewImages.slice(0, 5).map((img, i) => (
                    <img key={i} src={img} alt="" className="h-9 w-9 rounded-md object-cover ring-1 ring-white/10" />
                  ))}
                  {(c.itemCount ?? 0) > 5 && (
                    <div className="h-9 w-9 rounded-md bg-white/[0.04] flex items-center justify-center text-xs text-muted-foreground">
                      +{(c.itemCount ?? 0) - 5}
                    </div>
                  )}
                </div>
              )}

              <h4 className="text-sm font-semibold text-foreground truncate">{c.title}</h4>
              {c.description && <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{c.description}</p>}
              <div className="flex items-center gap-3 mt-2">
                <div className="flex items-center gap-1.5">
                  {c.user.image && <img src={c.user.image} alt="" className="h-4 w-4 rounded-full ring-1 ring-white/10" referrerPolicy="no-referrer" />}
                  <span className="text-xs text-muted-foreground/60">{c.user.name ?? "Anonymous"}</span>
                </div>
                <span className="text-xs text-muted-foreground/40 capitalize">{c.entityType}s</span>
                {c.format === "tier-list" && <span className="text-xs text-muted-foreground/40">{c.itemCount ?? 0} items</span>}
                {c.format === "tier-list" && (c.playCount ?? 0) > 0 && (
                  <span className="text-xs text-muted-foreground/40 flex items-center gap-0.5">
                    <Users className="h-3 w-3" /> {c.playCount}
                  </span>
                )}
                <button
                  onClick={e => {
                    e.stopPropagation();
                    setThreadTarget({
                      type: c.format === "tier-list" ? "tierList" : "bracket",
                      id: c.id,
                      title: c.title,
                    });
                  }}
                  className="text-xs text-muted-foreground/40 flex items-center gap-1 hover:text-foreground transition-colors ml-auto"
                >
                  <MessageSquare className="h-3 w-3" />
                  {c.threadCount ?? 0}
                </button>
              </div>
            </button>
          ))}
        </div>
      )}

      {threadTarget && (
        <ThreadPanel
          parentType={threadTarget.type}
          parentId={threadTarget.id}
          parentTitle={threadTarget.title}
          onClose={() => setThreadTarget(null)}
        />
      )}
    </div>
  );
}
