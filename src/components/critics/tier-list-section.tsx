"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, LayoutGrid, Search, X, MessageSquare, Trash2 } from "lucide-react";
import { toast } from "sonner";
import TierListEditor from "./tier-list-editor";
import ThreadPanel from "./thread-panel";

type TierList = {
  id: string;
  user: { id: string; name: string | null; image: string | null };
  title: string;
  description: string | null;
  entityType: string;
  isPublic: boolean;
  createdAt: string;
  _count?: { items: number; threads: number };
  previewImages?: string[];
};

export default function TierListSection() {
  const [lists, setLists] = useState<TierList[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showEditor, setShowEditor] = useState(false);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [threadListId, setThreadListId] = useState<string | null>(null);

  const fetchLists = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/critics/tier-lists?limit=30");
      if (!res.ok) throw new Error();
      const data = await res.json();
      setLists(data.tierLists);
    } catch {
      toast.error("Failed to load tier lists");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchLists(); }, [fetchLists]);

  const filtered = search
    ? lists.filter(l => l.title.toLowerCase().includes(search.toLowerCase()) || l.user.name?.toLowerCase().includes(search.toLowerCase()))
    : lists;

  if (showEditor || viewingId) {
    return (
      <TierListEditor
        tierListId={viewingId}
        onClose={() => { setShowEditor(false); setViewingId(null); }}
        onSaved={() => { setShowEditor(false); setViewingId(null); fetchLists(); }}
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
            placeholder="Search tier lists..."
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
          Create Tier List
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-accent" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <LayoutGrid className="h-10 w-10 text-muted-foreground/20 mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">
            {search ? "No tier lists match your search" : "No tier lists yet. Create one!"}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filtered.map(list => (
            <button
              key={list.id}
              onClick={() => setViewingId(list.id)}
              className="flex flex-col p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] hover:bg-white/[0.04] transition-colors text-left"
            >
              {list.previewImages && list.previewImages.length > 0 && (
                <div className="flex gap-1 mb-3">
                  {list.previewImages.slice(0, 5).map((img, i) => (
                    <img key={i} src={img} alt="" className="h-10 w-10 rounded-md object-cover ring-1 ring-white/10" />
                  ))}
                  {(list._count?.items ?? 0) > 5 && (
                    <div className="h-10 w-10 rounded-md bg-white/[0.04] flex items-center justify-center text-xs text-muted-foreground">
                      +{(list._count?.items ?? 0) - 5}
                    </div>
                  )}
                </div>
              )}
              <h4 className="text-sm font-semibold text-foreground truncate">{list.title}</h4>
              {list.description && <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{list.description}</p>}
              <div className="flex items-center gap-3 mt-2">
                <div className="flex items-center gap-1.5">
                  {list.user.image && <img src={list.user.image} alt="" className="h-4 w-4 rounded-full ring-1 ring-white/10" referrerPolicy="no-referrer" />}
                  <span className="text-xs text-muted-foreground/60">{list.user.name ?? "Anonymous"}</span>
                </div>
                <span className="text-xs text-muted-foreground/40 capitalize">{list.entityType}s</span>
                <span className="text-xs text-muted-foreground/40">{list._count?.items ?? 0} items</span>
                <button
                  onClick={e => { e.stopPropagation(); setThreadListId(list.id); }}
                  className="text-xs text-muted-foreground/40 flex items-center gap-1 hover:text-foreground transition-colors ml-auto"
                >
                  <MessageSquare className="h-3 w-3" />
                  {list._count?.threads ?? 0}
                </button>
              </div>
            </button>
          ))}
        </div>
      )}

      {threadListId && (
        <ThreadPanel
          parentType="tierList"
          parentId={threadListId}
          parentTitle={lists.find(l => l.id === threadListId)?.title}
          onClose={() => setThreadListId(null)}
        />
      )}
    </div>
  );
}
