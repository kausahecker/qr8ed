"use client";

import { useCallback, useEffect, useState } from "react";
import { X, ArrowUp, ArrowDown, MessageSquare, Send, CornerDownRight } from "lucide-react";
import { toast } from "sonner";

type Reply = {
  id: string;
  user: { id: string; name: string | null; image: string | null };
  body: string;
  parentId: string | null;
  createdAt: string;
  score: number;
  userVote: number;
};

type Thread = {
  id: string;
  user: { id: string; name: string | null; image: string | null };
  title: string;
  body: string;
  category: string;
  createdAt: string;
  score: number;
  userVote: number;
  _count?: { replies: number };
  entityName?: string;
  entityImage?: string;
};

type Props = {
  parentType: "review" | "tierList" | "bracket" | "standalone";
  parentId?: string;
  parentTitle?: string;
  threadId?: string;
  onClose: () => void;
};

export default function ThreadPanel({ parentType, parentId, parentTitle, threadId: initialThreadId, onClose }: Props) {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selectedThread, setSelectedThread] = useState<string | null>(initialThreadId ?? null);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [showNewThread, setShowNewThread] = useState(false);
  const [creating, setCreating] = useState(false);

  const fetchThreads = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (parentType === "review" && parentId) params.set("reviewId", parentId);
      else if (parentType === "tierList" && parentId) params.set("tierListId", parentId);
      else if (parentType === "bracket" && parentId) params.set("bracketId", parentId);
      const res = await fetch(`/api/critics/threads?${params}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setThreads(data.threads);
    } catch {
      toast.error("Failed to load discussions");
    } finally {
      setLoading(false);
    }
  }, [parentType, parentId]);

  const fetchReplies = useCallback(async (tid: string) => {
    try {
      const res = await fetch(`/api/critics/threads/${tid}/replies?limit=100`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setReplies(data.replies);
    } catch {
      toast.error("Failed to load replies");
    }
  }, []);

  useEffect(() => { fetchThreads(); }, [fetchThreads]);
  useEffect(() => { if (selectedThread) fetchReplies(selectedThread); }, [selectedThread, fetchReplies]);

  const createThread = async () => {
    if (!newTitle.trim() || !newBody.trim()) return;
    setCreating(true);
    try {
      const payload: Record<string, unknown> = { title: newTitle.trim(), body: newBody.trim() };
      if (parentType === "review" && parentId) payload.reviewId = parentId;
      else if (parentType === "tierList" && parentId) payload.tierListId = parentId;
      else if (parentType === "bracket" && parentId) payload.bracketId = parentId;
      const res = await fetch("/api/critics/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error();
      setNewTitle("");
      setNewBody("");
      setShowNewThread(false);
      fetchThreads();
    } catch {
      toast.error("Failed to create thread");
    } finally {
      setCreating(false);
    }
  };

  const sendReply = async () => {
    if (!replyText.trim() || !selectedThread) return;
    setSending(true);
    try {
      const res = await fetch(`/api/critics/threads/${selectedThread}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: replyText.trim(), parentId: replyTo }),
      });
      if (!res.ok) throw new Error();
      setReplyText("");
      setReplyTo(null);
      fetchReplies(selectedThread);
    } catch {
      toast.error("Failed to post reply");
    } finally {
      setSending(false);
    }
  };

  const vote = async (type: "thread" | "reply", id: string, value: number) => {
    try {
      const payload: Record<string, unknown> = { value };
      if (type === "thread") payload.threadId = id; else payload.replyId = id;
      await fetch("/api/critics/votes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (type === "thread") {
        setThreads(prev => prev.map(t => t.id === id ? { ...t, score: t.score + value - t.userVote, userVote: value } : t));
      } else {
        setReplies(prev => prev.map(r => r.id === id ? { ...r, score: r.score + value - r.userVote, userVote: value } : r));
      }
    } catch {
      toast.error("Failed to vote");
    }
  };

  const VoteButtons = ({ type, id, score, userVote }: { type: "thread" | "reply"; id: string; score: number; userVote: number }) => (
    <div className="flex flex-col items-center gap-0.5">
      <button
        onClick={() => vote(type, id, userVote === 1 ? 0 : 1)}
        className={`p-0.5 transition-colors ${userVote === 1 ? "text-accent" : "text-muted-foreground/40 hover:text-accent/60"}`}
      >
        <ArrowUp className="h-3.5 w-3.5" />
      </button>
      <span className={`text-xs font-medium ${score > 0 ? "text-accent" : score < 0 ? "text-red-400" : "text-muted-foreground/50"}`}>
        {score}
      </span>
      <button
        onClick={() => vote(type, id, userVote === -1 ? 0 : -1)}
        className={`p-0.5 transition-colors ${userVote === -1 ? "text-red-400" : "text-muted-foreground/40 hover:text-red-400/60"}`}
      >
        <ArrowDown className="h-3.5 w-3.5" />
      </button>
    </div>
  );

  const currentThread = threads.find(t => t.id === selectedThread);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md bg-surface border-l border-white/[0.06] shadow-2xl flex flex-col h-full">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06] shrink-0">
          <div className="min-w-0">
            {selectedThread && currentThread ? (
              <button onClick={() => { setSelectedThread(null); setReplies([]); }} className="text-xs text-accent hover:underline mb-0.5 block">
                &larr; Back to threads
              </button>
            ) : null}
            <h3 className="text-sm font-semibold truncate">
              {selectedThread && currentThread ? currentThread.title : (parentTitle ? `Discussions: ${parentTitle}` : "Discussions")}
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-white/[0.04]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {selectedThread && currentThread ? (
            <div className="p-4 space-y-3">
              <div className="flex gap-3 p-3 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                <VoteButtons type="thread" id={currentThread.id} score={currentThread.score} userVote={currentThread.userVote} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    {currentThread.user.image && <img src={currentThread.user.image} alt="" className="h-5 w-5 rounded-full ring-1 ring-white/10" referrerPolicy="no-referrer" />}
                    <span className="text-xs text-muted-foreground">{currentThread.user.name ?? "Anonymous"}</span>
                    <span className="text-xs text-muted-foreground/50">{new Date(currentThread.createdAt).toLocaleDateString()}</span>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{currentThread.body}</p>
                </div>
              </div>

              {replies.map(reply => (
                <div key={reply.id} className={`flex gap-2.5 ${reply.parentId ? "ml-6" : ""}`}>
                  {reply.parentId && <CornerDownRight className="h-3.5 w-3.5 text-muted-foreground/20 mt-3 shrink-0" />}
                  <div className="flex gap-2.5 flex-1 p-2.5 rounded-lg hover:bg-white/[0.02] transition-colors">
                    <VoteButtons type="reply" id={reply.id} score={reply.score} userVote={reply.userVote} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        {reply.user.image && <img src={reply.user.image} alt="" className="h-4 w-4 rounded-full ring-1 ring-white/10" referrerPolicy="no-referrer" />}
                        <span className="text-xs text-muted-foreground">{reply.user.name ?? "Anonymous"}</span>
                        <span className="text-xs text-muted-foreground/40">{new Date(reply.createdAt).toLocaleDateString()}</span>
                      </div>
                      <p className="text-sm text-muted-foreground/80 leading-relaxed whitespace-pre-wrap">{reply.body}</p>
                      <button
                        onClick={() => setReplyTo(reply.id)}
                        className="mt-1 text-xs text-muted-foreground/50 hover:text-accent transition-colors"
                      >
                        Reply
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-accent" />
            </div>
          ) : (
            <div className="p-4 space-y-2">
              {!showNewThread && (
                <button
                  onClick={() => setShowNewThread(true)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-dashed border-white/[0.1] text-sm text-muted-foreground hover:text-foreground hover:border-white/20 transition-colors mb-3"
                >
                  <MessageSquare className="h-4 w-4" />
                  Start a discussion
                </button>
              )}
              {showNewThread && (
                <div className="p-3 rounded-lg bg-white/[0.02] border border-white/[0.06] space-y-3 mb-3">
                  <input
                    type="text"
                    value={newTitle}
                    onChange={e => setNewTitle(e.target.value)}
                    placeholder="Discussion title..."
                    className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-accent/50"
                    autoFocus
                  />
                  <textarea
                    value={newBody}
                    onChange={e => setNewBody(e.target.value)}
                    placeholder="What do you think?"
                    rows={3}
                    className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-accent/50 resize-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button onClick={() => setShowNewThread(false)} className="px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground">Cancel</button>
                    <button
                      onClick={createThread}
                      disabled={creating || !newTitle.trim() || !newBody.trim()}
                      className="px-4 py-1.5 text-xs font-medium bg-accent text-white rounded-lg hover:bg-accent/90 disabled:opacity-50 active:scale-95"
                    >
                      {creating ? "Posting..." : "Post"}
                    </button>
                  </div>
                </div>
              )}
              {threads.length === 0 && !showNewThread ? (
                <p className="text-center text-sm text-muted-foreground/50 py-8">No discussions yet</p>
              ) : (
                threads.map(t => (
                  <button
                    key={t.id}
                    onClick={() => setSelectedThread(t.id)}
                    className="w-full flex gap-3 p-3 rounded-lg hover:bg-white/[0.03] transition-colors text-left"
                  >
                    <VoteButtons type="thread" id={t.id} score={t.score} userVote={t.userVote} />
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-medium text-foreground truncate">{t.title}</h4>
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{t.body}</p>
                      <div className="flex items-center gap-3 mt-1.5">
                        <span className="text-xs text-muted-foreground/50">{t.user.name ?? "Anonymous"}</span>
                        <span className="text-xs text-muted-foreground/40 flex items-center gap-1">
                          <MessageSquare className="h-3 w-3" />
                          {t._count?.replies ?? 0}
                        </span>
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {selectedThread && (
          <div className="shrink-0 border-t border-white/[0.06] p-3">
            {replyTo && (
              <div className="flex items-center gap-2 mb-2 text-xs text-muted-foreground">
                <CornerDownRight className="h-3 w-3" />
                Replying to comment
                <button onClick={() => setReplyTo(null)} className="text-accent hover:underline ml-auto">Cancel</button>
              </div>
            )}
            <div className="flex gap-2">
              <input
                type="text"
                value={replyText}
                onChange={e => setReplyText(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendReply(); } }}
                placeholder="Write a reply..."
                className="flex-1 rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-accent/50"
              />
              <button
                onClick={sendReply}
                disabled={sending || !replyText.trim()}
                className="p-2 rounded-lg bg-accent text-white hover:bg-accent/90 disabled:opacity-50 transition-colors active:scale-95"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
