"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageSquare, Search, X, Plus, Filter } from "lucide-react";
import { toast } from "sonner";
import ThreadPanel from "./thread-panel";

type Thread = {
  id: string;
  user: { id: string; name: string | null; image: string | null };
  title: string;
  body: string;
  category: string;
  entityName?: string;
  entityImage?: string;
  createdAt: string;
  score: number;
  userVote: number;
  _count?: { replies: number };
};

const CATEGORIES = [
  { key: "all", label: "All" },
  { key: "general", label: "General" },
  { key: "recommendations", label: "Recommendations" },
  { key: "hot-takes", label: "Hot Takes" },
  { key: "questions", label: "Questions" },
  { key: "news", label: "News" },
];

export default function DiscussionsTab() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [selectedThread, setSelectedThread] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [newCategory, setNewCategory] = useState("general");
  const [creating, setCreating] = useState(false);

  const fetchThreads = useCallback(async (append = false, cursorVal?: string) => {
    if (!append) setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "20" });
      if (category !== "all") params.set("category", category);
      if (cursorVal) params.set("cursor", cursorVal);
      const res = await fetch(`/api/critics/threads?${params}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setThreads(prev => append ? [...prev, ...data.threads] : data.threads);
      setCursor(data.nextCursor);
      setHasMore(!!data.nextCursor);
    } catch {
      toast.error("Failed to load discussions");
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => { fetchThreads(); }, [fetchThreads]);

  const createThread = async () => {
    if (!newTitle.trim() || !newBody.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/critics/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle.trim(), body: newBody.trim(), category: newCategory }),
      });
      if (!res.ok) throw new Error();
      setNewTitle("");
      setNewBody("");
      setShowCreate(false);
      fetchThreads();
      toast.success("Discussion posted");
    } catch {
      toast.error("Failed to create discussion");
    } finally {
      setCreating(false);
    }
  };

  const filtered = search
    ? threads.filter(t =>
        t.title.toLowerCase().includes(search.toLowerCase()) ||
        t.body.toLowerCase().includes(search.toLowerCase()) ||
        t.user.name?.toLowerCase().includes(search.toLowerCase())
      )
    : threads;

  const categoryColor = (cat: string) => {
    switch (cat) {
      case "hot-takes": return "text-orange-400 bg-orange-400/10";
      case "recommendations": return "text-emerald-400 bg-emerald-400/10";
      case "questions": return "text-blue-400 bg-blue-400/10";
      case "news": return "text-purple-400 bg-purple-400/10";
      default: return "text-muted-foreground bg-white/[0.04]";
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search discussions..."
            className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] pl-9 pr-8 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-accent/50"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent/90 active:scale-95"
        >
          <Plus className="h-4 w-4" />
          New Thread
        </button>
      </div>

      <div className="flex items-center gap-1.5 mb-5 overflow-x-auto pb-1 scrollbar-none">
        {CATEGORIES.map(c => (
          <button
            key={c.key}
            onClick={() => setCategory(c.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
              category === c.key
                ? "bg-accent/20 text-accent"
                : "bg-white/[0.04] text-muted-foreground hover:text-foreground"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {showCreate && (
        <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-4 mb-5 space-y-3">
          <input
            type="text"
            value={newTitle}
            onChange={e => setNewTitle(e.target.value)}
            placeholder="Thread title..."
            className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-accent/50"
            autoFocus
          />
          <textarea
            value={newBody}
            onChange={e => setNewBody(e.target.value)}
            placeholder="Share your thoughts..."
            rows={4}
            className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-accent/50 resize-none"
          />
          <div className="flex items-center justify-between">
            <div className="flex gap-1.5">
              {CATEGORIES.filter(c => c.key !== "all").map(c => (
                <button
                  key={c.key}
                  onClick={() => setNewCategory(c.key)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    newCategory === c.key ? categoryColor(c.key) : "bg-white/[0.03] text-muted-foreground/50 hover:text-muted-foreground"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button onClick={() => setShowCreate(false)} className="px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground">Cancel</button>
              <button
                onClick={createThread}
                disabled={creating || !newTitle.trim() || !newBody.trim()}
                className="px-4 py-1.5 text-xs font-medium bg-accent text-white rounded-lg hover:bg-accent/90 disabled:opacity-50 active:scale-95"
              >
                {creating ? "Posting..." : "Post"}
              </button>
            </div>
          </div>
        </div>
      )}

      {loading && threads.length === 0 ? (
        <div className="flex items-center justify-center py-20">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-accent" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <MessageSquare className="h-10 w-10 text-muted-foreground/20 mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">
            {search ? "No discussions match your search" : "No discussions yet. Start one!"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(thread => (
            <button
              key={thread.id}
              onClick={() => setSelectedThread(thread.id)}
              className="w-full flex items-start gap-3 p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] hover:bg-white/[0.04] transition-colors text-left"
            >
              <div className="flex flex-col items-center gap-0.5 pt-0.5 shrink-0">
                <span className={`text-xs font-bold ${thread.score > 0 ? "text-accent" : thread.score < 0 ? "text-red-400" : "text-muted-foreground/40"}`}>
                  {thread.score > 0 ? `+${thread.score}` : thread.score}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${categoryColor(thread.category)}`}>
                    {thread.category.replace("-", " ")}
                  </span>
                  {thread.entityName && (
                    <span className="text-xs text-muted-foreground/50 truncate">
                      {thread.entityName}
                    </span>
                  )}
                </div>
                <h4 className="text-sm font-medium text-foreground truncate">{thread.title}</h4>
                <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{thread.body}</p>
                <div className="flex items-center gap-3 mt-2">
                  <div className="flex items-center gap-1.5">
                    {thread.user.image && <img src={thread.user.image} alt="" className="h-4 w-4 rounded-full ring-1 ring-white/10" referrerPolicy="no-referrer" />}
                    <span className="text-xs text-muted-foreground/60">{thread.user.name ?? "Anonymous"}</span>
                  </div>
                  <span className="text-xs text-muted-foreground/40">{new Date(thread.createdAt).toLocaleDateString()}</span>
                  <span className="text-xs text-muted-foreground/40 flex items-center gap-1">
                    <MessageSquare className="h-3 w-3" />
                    {thread._count?.replies ?? 0}
                  </span>
                </div>
              </div>
              {thread.entityImage && (
                <img src={thread.entityImage} alt="" className="h-10 w-10 rounded-md object-cover ring-1 ring-white/10 shrink-0" />
              )}
            </button>
          ))}
          {hasMore && (
            <div className="flex justify-center py-4">
              <button
                onClick={() => fetchThreads(true, cursor!)}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Load more
              </button>
            </div>
          )}
        </div>
      )}

      {selectedThread && (
        <ThreadPanel
          parentType="standalone"
          threadId={selectedThread}
          onClose={() => setSelectedThread(null)}
        />
      )}
    </div>
  );
}
