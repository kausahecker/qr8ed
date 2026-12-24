"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trophy, Search, X, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import BracketEditor from "./bracket-editor";
import BracketViewer from "./bracket-viewer";
import ThreadPanel from "./thread-panel";

type Bracket = {
  id: string;
  user: { id: string; name: string | null; image: string | null };
  title: string;
  description: string | null;
  entityType: string;
  size: number;
  status: string;
  createdAt: string;
  _count?: { matchups: number; threads: number };
};

export default function BracketSection() {
  const [brackets, setBrackets] = useState<Bracket[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showEditor, setShowEditor] = useState(false);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [threadBracketId, setThreadBracketId] = useState<string | null>(null);

  const fetchBrackets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/critics/brackets?limit=30");
      if (!res.ok) throw new Error();
      const data = await res.json();
      setBrackets(data.brackets);
    } catch {
      toast.error("Failed to load brackets");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchBrackets(); }, [fetchBrackets]);

  const filtered = search
    ? brackets.filter(b => b.title.toLowerCase().includes(search.toLowerCase()) || b.user.name?.toLowerCase().includes(search.toLowerCase()))
    : brackets;

  if (showEditor) {
    return (
      <BracketEditor
        onClose={() => setShowEditor(false)}
        onSaved={() => { setShowEditor(false); fetchBrackets(); }}
      />
    );
  }

  if (viewingId) {
    return (
      <BracketViewer
        bracketId={viewingId}
        onClose={() => setViewingId(null)}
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
            placeholder="Search brackets..."
            className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] pl-9 pr-8 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-accent/50"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <button
          onClick={() => setShowEditor(true)}
          className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent/90 active:scale-95"
        >
          <Plus className="h-4 w-4" />
          Create Bracket
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-accent" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <Trophy className="h-10 w-10 text-muted-foreground/20 mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">
            {search ? "No brackets match your search" : "No brackets yet. Create one!"}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filtered.map(bracket => (
            <button
              key={bracket.id}
              onClick={() => setViewingId(bracket.id)}
              className="flex flex-col p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] hover:bg-white/[0.04] transition-colors text-left"
            >
              <div className="flex items-center gap-2 mb-2">
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                  bracket.status === "completed" ? "bg-emerald-400/10 text-emerald-400" : "bg-amber-400/10 text-amber-400"
                }`}>
                  {bracket.status === "completed" ? "Completed" : "Voting"}
                </span>
                <span className="text-xs text-muted-foreground/40">{bracket.size} participants</span>
              </div>
              <h4 className="text-sm font-semibold text-foreground truncate">{bracket.title}</h4>
              {bracket.description && <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{bracket.description}</p>}
              <div className="flex items-center gap-3 mt-2">
                <div className="flex items-center gap-1.5">
                  {bracket.user.image && <img src={bracket.user.image} alt="" className="h-4 w-4 rounded-full ring-1 ring-white/10" referrerPolicy="no-referrer" />}
                  <span className="text-xs text-muted-foreground/60">{bracket.user.name ?? "Anonymous"}</span>
                </div>
                <span className="text-xs text-muted-foreground/40 capitalize">{bracket.entityType}s</span>
                <button
                  onClick={e => { e.stopPropagation(); setThreadBracketId(bracket.id); }}
                  className="text-xs text-muted-foreground/40 flex items-center gap-1 hover:text-foreground transition-colors ml-auto"
                >
                  <MessageSquare className="h-3 w-3" />
                  {bracket._count?.threads ?? 0}
                </button>
              </div>
            </button>
          ))}
        </div>
      )}

      {threadBracketId && (
        <ThreadPanel
          parentType="bracket"
          parentId={threadBracketId}
          parentTitle={brackets.find(b => b.id === threadBracketId)?.title}
          onClose={() => setThreadBracketId(null)}
        />
      )}
    </div>
  );
}
