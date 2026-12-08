"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import {
  Search, X, User, Users, Send, ArrowLeft, UserPlus,
  ChevronDown, MessageCircle, Bell, Music, BookmarkPlus, Bookmark, Check, Library,
} from "lucide-react";
import AppShell from "@/components/app-shell";

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 200);
}

type UserInfo = { id: string; name: string | null; image: string | null };
type MessageData = { id: string; content: string; createdAt: string; sender: UserInfo; senderId: string };
type ConversationData = {
  id: string; isGroup: boolean; name: string; image: string | null;
  members: UserInfo[];
  lastMessage: { content: string; senderName: string | null; createdAt: string; senderId: string } | null;
  unread: boolean;
};
type TrackInfo = { name: string; artist: string; album?: string; image?: string };
type FriendActivity = {
  user: UserInfo;
  playing: boolean;
  track?: TrackInfo;
  lastPlayed?: TrackInfo;
};
type PendingRequest = { friendshipId: string; user: UserInfo; createdAt: string };
type SearchResult = UserInfo & { friendship: { status: string; direction: "sent" | "received" } | null };

type FriendPlaylist = {
  id: string; spotifyId?: string; source?: string; name: string;
  image?: string; tracks: number; owner: string;
};

type FriendEntry = {
  user: UserInfo;
  conversationId: string | null;
  lastMessage: ConversationData["lastMessage"];
  unread: boolean;
  activity: FriendActivity | null;
};

export default function FriendsPage() {
  const [friends, setFriends] = useState<UserInfo[]>([]);
  const [pending, setPending] = useState<PendingRequest[]>([]);
  const [outgoing, setOutgoing] = useState<UserInfo[]>([]);
  const [activity, setActivity] = useState<FriendActivity[]>([]);
  const [conversations, setConversations] = useState<ConversationData[]>([]);
  const [activeConv, setActiveConv] = useState<string | null>(null);
  const [activeFriend, setActiveFriend] = useState<UserInfo | null>(null);
  const [messages, setMessages] = useState<MessageData[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [requestsOpen, setRequestsOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState<Set<string>>(new Set());
  const [showProfile, setShowProfile] = useState(false);
  const [profilePlaylists, setProfilePlaylists] = useState<FriendPlaylist[]>([]);
  const [profileLoading, setProfileLoading] = useState(false);
  const [savedPlaylists, setSavedPlaylists] = useState<Set<string>>(new Set());
  const [savingPlaylist, setSavingPlaylist] = useState<Set<string>>(new Set());
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval>>(undefined);
  const activeConvRef = useRef<string | null>(null);
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const requestsRef = useRef<HTMLDivElement>(null);
  const profileFriendRef = useRef<UserInfo | null>(null);

  useEffect(() => { activeConvRef.current = activeConv; }, [activeConv]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (requestsRef.current && !requestsRef.current.contains(e.target as Node)) {
        setRequestsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const loadAll = useCallback(() => {
    Promise.all([
      fetch("/api/friends").then((r) => r.json()),
      fetch("/api/friends/activity").then((r) => r.json()),
      fetch("/api/chat").then((r) => r.json()),
    ]).then(([friendsData, activityData, chatData]) => {
      setFriends(friendsData.friends ?? []);
      setPending(friendsData.pending ?? []);
      setOutgoing(friendsData.outgoing ?? []);
      setActivity(activityData.activity ?? []);
      setConversations(chatData.conversations ?? []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadAll();
    const interval = setInterval(loadAll, 5000);
    return () => clearInterval(interval);
  }, [loadAll]);

  const loadMessages = useCallback((convId: string) => {
    setLoadingMessages(true);
    fetch(`/api/chat/${convId}/messages`).then((r) => r.json()).then((d) => {
      setMessages(d.messages ?? []);
      setLoadingMessages(false);
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }).catch(() => setLoadingMessages(false));
  }, []);

  const pollNewMessages = useCallback(() => {
    const convId = activeConvRef.current;
    if (!convId) return;
    setMessages((prev) => {
      const last = prev[prev.length - 1];
      if (last) {
        fetch(`/api/chat/${convId}/messages?after=${encodeURIComponent(last.createdAt)}`).then((r) => r.json()).then((d) => {
          if (d.messages?.length) {
            setMessages((p) => {
              const ids = new Set(p.map((m) => m.id));
              const newMsgs = (d.messages as MessageData[]).filter((m) => !ids.has(m.id));
              if (newMsgs.length) {
                setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
                return [...p, ...newMsgs];
              }
              return p;
            });
          }
        }).catch(() => {});
      }
      return prev;
    });
  }, []);

  useEffect(() => {
    if (activeConv) {
      loadMessages(activeConv);
      pollRef.current = setInterval(pollNewMessages, 3000);
    }
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [activeConv, loadMessages, pollNewMessages]);

  const friendEntries: FriendEntry[] = friends.map((f) => {
    const conv = conversations.find((c) => !c.isGroup && c.members.some((m) => m.id === f.id));
    const act = activity.find((a) => a.user.id === f.id) ?? null;
    return {
      user: f,
      conversationId: conv?.id ?? null,
      lastMessage: conv?.lastMessage ?? null,
      unread: conv?.unread ?? false,
      activity: act,
    };
  });

  friendEntries.sort((a, b) => {
    if (a.unread && !b.unread) return -1;
    if (!a.unread && b.unread) return 1;
    const aTime = a.lastMessage ? new Date(a.lastMessage.createdAt).getTime() : 0;
    const bTime = b.lastMessage ? new Date(b.lastMessage.createdAt).getTime() : 0;
    if (aTime !== bTime) return bTime - aTime;
    return (a.user.name ?? "").localeCompare(b.user.name ?? "");
  });

  async function openChat(friend: UserInfo, convId: string | null) {
    setActiveFriend(friend);
    setShowProfile(false);
    setSearchQuery("");
    setSearchResults([]);
    if (convId) {
      setActiveConv(convId);
    } else {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userIds: [friend.id] }),
      });
      const d = await res.json();
      if (d.conversation) {
        setActiveConv(d.conversation.id);
        loadAll();
      }
    }
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || !activeConv || sending) return;
    setSending(true);
    const content = input.trim();
    setInput("");
    try {
      const res = await fetch(`/api/chat/${activeConv}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const d = await res.json();
      if (d.message) {
        setMessages((prev) => {
          const ids = new Set(prev.map((m) => m.id));
          return ids.has(d.message.id) ? prev : [...prev, d.message];
        });
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
        loadAll();
      }
    } catch {}
    setSending(false);
  }

  async function refreshProfileSaved(friendId: string) {
    try {
      const res = await fetch(`/api/users/${friendId}/library`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        const playlists = d.playlists ?? [];
        setProfilePlaylists(playlists);
        setSavedPlaylists(new Set(playlists.filter((p: any) => p.savedByMe).map((p: any) => p.id)));
      }
    } catch {}
  }

  async function openProfile(friend: UserInfo) {
    setShowProfile(true);
    setProfileLoading(true);
    setProfilePlaylists([]);
    setSavedPlaylists(new Set());
    profileFriendRef.current = friend;
    await refreshProfileSaved(friend.id);
    setProfileLoading(false);
  }

  useEffect(() => {
    function onRefresh() {
      if (profileFriendRef.current && showProfile) {
        refreshProfileSaved(profileFriendRef.current.id);
      }
    }
    function onPageShow(e: PageTransitionEvent) {
      if (e.persisted) onRefresh();
    }
    function onVisibility() {
      if (document.visibilityState === "visible") onRefresh();
    }
    window.addEventListener("focus", onRefresh);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", onRefresh);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [showProfile]);

  async function toggleSavePlaylist(playlistId: string) {
    const playlist = profilePlaylists.find((p: any) => p.id === playlistId);
    if (!playlist) return;
    const alreadySaved = savedPlaylists.has(playlistId);
    // Optimistic update — flip immediately, revert on failure
    if (alreadySaved) {
      setSavedPlaylists((s) => { const n = new Set(s); n.delete(playlistId); return n; });
    } else {
      setSavedPlaylists((s) => new Set(s).add(playlistId));
    }
    setSavingPlaylist((s) => new Set(s).add(playlistId));
    try {
      if (alreadySaved) {
        const deleteSpotifyId = playlist.spotifyId || `saved_${playlistId}`;
        const res = await fetch("/api/library", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ spotifyId: deleteSpotifyId }),
        });
        if (!res.ok) {
          setSavedPlaylists((s) => new Set(s).add(playlistId));
        }
      } else {
        const res = await fetch("/api/library", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            playlists: [{
              spotifyId: playlist.spotifyId ?? `saved_${playlistId}`,
              name: playlist.name,
              image: playlist.image,
              tracks: playlist.tracks ?? 0,
              owner: playlist.owner ?? "",
            }],
          }),
        });
        if (!res.ok) {
          setSavedPlaylists((s) => { const n = new Set(s); n.delete(playlistId); return n; });
        }
      }
    } catch {
      // Revert on network error
      if (alreadySaved) {
        setSavedPlaylists((s) => new Set(s).add(playlistId));
      } else {
        setSavedPlaylists((s) => { const n = new Set(s); n.delete(playlistId); return n; });
      }
    }
    setSavingPlaylist((s) => { const n = new Set(s); n.delete(playlistId); return n; });
  }

  function handleSearch(q: string) {
    setSearchQuery(q);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (q.trim().length < 2) { setSearchResults([]); return; }
    setSearching(true);
    searchTimeout.current = setTimeout(() => {
      fetch(`/api/friends/search?q=${encodeURIComponent(q.trim())}`)
        .then((r) => r.json())
        .then((d) => setSearchResults(d.users ?? []))
        .catch(() => setSearchResults([]))
        .finally(() => setSearching(false));
    }, 300);
  }

  async function sendRequest(userId: string) {
    setActionLoading((s) => new Set(s).add(userId));
    try {
      await fetch("/api/friends/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      loadAll();
      if (searchQuery.trim().length >= 2) handleSearch(searchQuery);
    } catch {}
    setActionLoading((s) => { const n = new Set(s); n.delete(userId); return n; });
  }

  async function respond(friendshipId: string, action: "accept" | "reject") {
    setActionLoading((s) => new Set(s).add(friendshipId));
    try {
      await fetch("/api/friends/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ friendshipId, action }),
      });
      loadAll();
    } catch {}
    setActionLoading((s) => { const n = new Set(s); n.delete(friendshipId); return n; });
  }

  function formatTime(dateStr: string) {
    const d = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    if (diff < 60000) return "now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
    if (diff < 86400000) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  }

  function getActivityLine(act: FriendActivity | null): React.ReactNode {
    if (!act) return <span className="text-muted">Not listening</span>;
    if (act.playing && act.track) {
      return (
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#1DB954] shrink-0" />
          <span className="truncate">
            <Link
              href={`/track/${slugify(`${act.track.artist}-${act.track.name}`)}?track=${encodeURIComponent(act.track.name)}&artist=${encodeURIComponent(act.track.artist)}${act.track.album ? `&album=${encodeURIComponent(act.track.album)}` : ""}`}
              className="hover:text-accent transition-colors"
              onClick={(e) => e.stopPropagation()}
            >
              {act.track.name}
            </Link>
            {" · "}
            <Link
              href={`/artist/${slugify(act.track.artist)}?name=${encodeURIComponent(act.track.artist)}`}
              className="hover:text-accent transition-colors"
              onClick={(e) => e.stopPropagation()}
            >
              {act.track.artist}
            </Link>
          </span>
        </span>
      );
    }
    if (act.lastPlayed) {
      return (
        <span className="truncate">
          <Link
            href={`/track/${slugify(`${act.lastPlayed.artist}-${act.lastPlayed.name}`)}?track=${encodeURIComponent(act.lastPlayed.name)}&artist=${encodeURIComponent(act.lastPlayed.artist)}${act.lastPlayed.album ? `&album=${encodeURIComponent(act.lastPlayed.album)}` : ""}`}
            className="hover:text-accent transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            {act.lastPlayed.name}
          </Link>
          {" · "}
          <Link
            href={`/artist/${slugify(act.lastPlayed.artist)}?name=${encodeURIComponent(act.lastPlayed.artist)}`}
            className="hover:text-accent transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            {act.lastPlayed.artist}
          </Link>
        </span>
      );
    }
    return <span className="text-muted">Not listening</span>;
  }

  const showSearch = searchQuery.trim().length >= 2;

  return (
    <AppShell>
      <div className="flex h-full">
        {/* Left panel — friend list */}
        <div className={`w-full sm:w-80 shrink-0 border-r border-border flex flex-col ${activeConv ? "hidden sm:flex" : "flex"}`}>
          {/* Header with search + requests dropdown */}
          <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted pointer-events-none" />
              <input
                type="text"
                placeholder="Search users to add..."
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                className="w-full rounded-lg ring-1 ring-border bg-surface py-2 pl-9 pr-8 text-sm text-foreground placeholder:text-muted outline-none transition-all focus:ring-accent"
              />
              {searchQuery && (
                <button onClick={() => { setSearchQuery(""); setSearchResults([]); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-foreground">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {/* Requests dropdown */}
            <div className="relative" ref={requestsRef}>
              <button
                onClick={() => setRequestsOpen(!requestsOpen)}
                className="relative rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
              >
                <Bell className="h-5 w-5" />
                {pending.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-white">
                    {pending.length}
                  </span>
                )}
              </button>
              {requestsOpen && (
                <div className="absolute right-0 top-full mt-1 w-72 rounded-xl ring-1 ring-border bg-surface shadow-xl z-50 overflow-hidden">
                  <div className="border-b border-border px-4 py-2.5">
                    <p className="text-xs font-semibold">Friend Requests</p>
                  </div>
                  {pending.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-muted-foreground">No pending requests</div>
                  ) : (
                    <div className="divide-y divide-border max-h-72 overflow-y-auto">
                      {pending.map((p) => (
                        <div key={p.friendshipId} className="flex items-center gap-3 px-4 py-3">
                          {p.user.image ? (
                            <img src={p.user.image} alt="" className="h-8 w-8 rounded-full ring-1 ring-border shrink-0" referrerPolicy="no-referrer" />
                          ) : (
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-hover ring-1 ring-border text-muted shrink-0">
                              <User className="h-4 w-4" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium truncate">{p.user.name ?? "Unknown"}</p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => respond(p.friendshipId, "accept")}
                              disabled={actionLoading.has(p.friendshipId)}
                              className="rounded-md bg-accent px-2.5 py-1 text-[11px] font-medium text-white hover:opacity-90 disabled:opacity-50"
                            >
                              Accept
                            </button>
                            <button
                              onClick={() => respond(p.friendshipId, "reject")}
                              disabled={actionLoading.has(p.friendshipId)}
                              className="rounded-md ring-1 ring-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground disabled:opacity-50"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {outgoing.length > 0 && (
                    <>
                      <div className="border-t border-border px-4 py-2">
                        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Sent</p>
                      </div>
                      <div className="divide-y divide-border max-h-36 overflow-y-auto">
                        {outgoing.map((u) => (
                          <div key={u.id} className="flex items-center gap-3 px-4 py-2.5 opacity-60">
                            {u.image ? (
                              <img src={u.image} alt="" className="h-7 w-7 rounded-full ring-1 ring-border" referrerPolicy="no-referrer" />
                            ) : (
                              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-hover ring-1 ring-border text-muted">
                                <User className="h-3.5 w-3.5" />
                              </div>
                            )}
                            <p className="text-xs font-medium truncate flex-1">{u.name ?? "Unknown"}</p>
                            <span className="text-[10px] text-muted-foreground">Waiting...</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Search results overlay */}
          {showSearch ? (
            <div className="flex-1 overflow-y-auto">
              <div className="px-4 pt-3 pb-1">
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                  {searching ? "Searching..." : `${searchResults.length} result${searchResults.length !== 1 ? "s" : ""}`}
                </p>
              </div>
              {searchResults.length === 0 && !searching ? (
                <div className="px-4 py-12 text-center text-sm text-muted">No users found</div>
              ) : (
                <div className="divide-y divide-border">
                  {searchResults.map((u) => {
                    const isFriend = u.friendship?.status === "accepted";
                    const friendEntry = isFriend ? friendEntries.find((fe) => fe.user.id === u.id) : null;
                    return (
                      <div
                        key={u.id}
                        className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-hover cursor-pointer"
                        onClick={() => isFriend ? openChat(u, friendEntry?.conversationId ?? null) : undefined}
                      >
                        {u.image ? (
                          <img src={u.image} alt="" className="h-10 w-10 rounded-full ring-1 ring-border shrink-0" referrerPolicy="no-referrer" />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover ring-1 ring-border text-muted shrink-0">
                            <User className="h-5 w-5" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate">{u.name ?? "Unknown"}</p>
                          {isFriend && friendEntry && (
                            <p className="text-xs text-muted-foreground truncate">{getActivityLine(friendEntry.activity)}</p>
                          )}
                        </div>
                        {isFriend ? (
                          <span className="text-[10px] text-muted-foreground shrink-0">Friends</span>
                        ) : u.friendship?.status === "pending" && u.friendship.direction === "sent" ? (
                          <span className="text-[10px] text-muted-foreground shrink-0">Sent</span>
                        ) : u.friendship?.status === "pending" && u.friendship.direction === "received" ? (
                          <button
                            onClick={(e) => { e.stopPropagation(); respond(u.id, "accept"); }}
                            disabled={actionLoading.has(u.id)}
                            className="rounded-lg bg-accent px-3 py-1.5 text-[11px] font-medium text-white hover:opacity-90 disabled:opacity-50 shrink-0"
                          >
                            Accept
                          </button>
                        ) : (
                          <button
                            onClick={(e) => { e.stopPropagation(); sendRequest(u.id); }}
                            disabled={actionLoading.has(u.id)}
                            className="rounded-lg ring-1 ring-accent/50 px-3 py-1.5 text-[11px] font-medium text-accent hover:bg-accent/10 disabled:opacity-50 shrink-0 flex items-center gap-1"
                          >
                            <UserPlus className="h-3 w-3" />
                            Add
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Friend chat list */
            <div className="flex-1 overflow-y-auto">
              {loading ? (
                <div className="flex justify-center py-16">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-muted border-t-accent" />
                </div>
              ) : friendEntries.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center px-4">
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-surface ring-1 ring-border">
                    <Users className="h-8 w-8 text-muted" />
                  </div>
                  <p className="text-sm font-medium">No friends yet</p>
                  <p className="mt-1.5 text-xs text-muted-foreground max-w-xs">Search for users above to add friends and start chatting</p>
                </div>
              ) : (
                <div>
                  {friendEntries.map((entry) => (
                    <button
                      key={entry.user.id}
                      onClick={() => openChat(entry.user, entry.conversationId)}
                      className={`w-full flex items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-hover ${activeConv && entry.conversationId === activeConv ? "bg-surface-hover" : ""}`}
                    >
                      <div className="relative shrink-0">
                        {entry.user.image ? (
                          <img src={entry.user.image} alt="" className="h-11 w-11 rounded-full ring-1 ring-border" referrerPolicy="no-referrer" />
                        ) : (
                          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-surface ring-1 ring-border text-muted">
                            <User className="h-5 w-5" />
                          </div>
                        )}
                        {entry.activity?.playing && (
                          <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1DB954] opacity-40" />
                            <span className="relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-background bg-[#1DB954]" />
                          </span>
                        )}
                        {entry.unread && (
                          <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-accent border-2 border-background" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <p className={`text-sm truncate ${entry.unread ? "font-semibold" : "font-medium"}`}>
                            {entry.user.name ?? "Unknown"}
                          </p>
                          {entry.lastMessage && (
                            <span className="text-[10px] text-muted-foreground shrink-0 ml-2">
                              {formatTime(entry.lastMessage.createdAt)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          {getActivityLine(entry.activity)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right panel — chat area */}
        <div className={`flex-1 flex flex-col ${!activeConv ? "hidden sm:flex" : "flex"}`}>
          {activeConv && activeFriend ? (
            <>
              {/* Chat header */}
              <div className="flex items-center gap-3 px-4 py-3 border-b border-border shrink-0">
                <button onClick={() => { if (showProfile) { setShowProfile(false); } else { setActiveConv(null); setActiveFriend(null); setShowProfile(false); } }} className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground transition-colors sm:hidden">
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <button
                  onClick={() => showProfile ? setShowProfile(false) : openProfile(activeFriend)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left hover:opacity-80 transition-opacity"
                >
                  {activeFriend.image ? (
                    <img src={activeFriend.image} alt="" className="h-9 w-9 rounded-full ring-1 ring-border shrink-0" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-surface ring-1 ring-border text-muted shrink-0">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{activeFriend.name ?? "Unknown"}</p>
                    {(() => {
                      const act = activity.find((a) => a.user.id === activeFriend.id);
                      if (act?.playing && act.track) {
                        return (
                          <p className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#1DB954] shrink-0" />
                            {act.track.name} · {act.track.artist}
                          </p>
                        );
                      }
                      return null;
                    })()}
                  </div>
                </button>
                {!showProfile && (
                  <button
                    onClick={() => openProfile(activeFriend)}
                    className="rounded-lg p-2 text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors shrink-0"
                    title={`View ${activeFriend.name}'s library`}
                  >
                    <Library className="h-4.5 w-4.5" />
                  </button>
                )}
              </div>

              {showProfile ? (
                <div className="flex-1 overflow-y-auto">
                  {/* Profile header */}
                  <div className="flex flex-col items-center pt-8 pb-6 px-4 border-b border-border">
                    {activeFriend.image ? (
                      <img src={activeFriend.image} alt="" className="h-20 w-20 rounded-full ring-2 ring-border mb-3" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-surface ring-2 ring-border text-muted mb-3">
                        <User className="h-10 w-10" />
                      </div>
                    )}
                    <p className="text-lg font-bold">{activeFriend.name ?? "Unknown"}</p>
                    {(() => {
                      const act = activity.find((a) => a.user.id === activeFriend.id);
                      if (act?.playing && act.track) {
                        return (
                          <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#1DB954] shrink-0" />
                            Listening to {act.track.name} by {act.track.artist}
                          </p>
                        );
                      }
                      if (act?.lastPlayed) {
                        return (
                          <p className="mt-1 text-xs text-muted-foreground">
                            Last played {act.lastPlayed.name} by {act.lastPlayed.artist}
                          </p>
                        );
                      }
                      return <p className="mt-1 text-xs text-muted-foreground">Not listening</p>;
                    })()}
                    <button
                      onClick={() => setShowProfile(false)}
                      className="mt-4 flex items-center gap-1.5 rounded-lg ring-1 ring-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Back to chat
                    </button>
                  </div>

                  {/* Library */}
                  <div className="p-4">
                    <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
                      <Music className="h-4 w-4 text-muted-foreground" />
                      {activeFriend.name?.split(" ")[0] ?? "Their"}&apos;s Library
                    </h3>
                    {profileLoading ? (
                      <div className="flex justify-center py-12">
                        <div className="h-6 w-6 animate-spin rounded-full border-2 border-muted border-t-accent" />
                      </div>
                    ) : profilePlaylists.length === 0 ? (
                      <div className="flex flex-col items-center py-12 text-center">
                        <Music className="h-10 w-10 text-muted opacity-40 mb-3" />
                        <p className="text-sm text-muted-foreground">No playlists yet</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {profilePlaylists.map((p) => (
                          <div key={p.id} className="group relative">
                            <Link href={p.spotifyId && !p.spotifyId.startsWith("local_") ? `/playlist/${p.spotifyId}` : `/playlist/${p.id}?source=${p.source || "custom"}`}>
                              <div className="relative aspect-square overflow-hidden rounded-xl bg-surface ring-1 ring-border transition-all duration-200 group-hover:ring-accent/30 group-hover:shadow-lg group-hover:shadow-accent/5">
                                {p.image ? (
                                  <>
                                    <img src={p.image} alt="" className="absolute inset-0 h-full w-full object-cover scale-110 blur-2xl saturate-150 opacity-80" />
                                    <img src={p.image} alt="" className="relative h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                                  </>
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center bg-surface text-muted">
                                    <Music className="h-8 w-8 opacity-40" />
                                  </div>
                                )}
                                {(p.source === "spotify" || p.spotifyId) && (
                                  <div className="absolute bottom-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#1DB954] shadow-md">
                                    <svg className="h-2.5 w-2.5" viewBox="0 0 24 24" fill="white">
                                      <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                                    </svg>
                                  </div>
                                )}
                              </div>
                              <p className="mt-2 truncate text-xs font-medium transition-colors group-hover:text-accent">{p.name}</p>
                              <p className="truncate text-[10px] text-muted">{p.tracks} track{p.tracks !== 1 && "s"}</p>
                            </Link>
                            <button
                              onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleSavePlaylist(p.id); }}
                              disabled={savingPlaylist.has(p.id)}
                              className={`absolute top-1 right-1 z-10 rounded-full backdrop-blur-sm p-2 shadow-lg transition-all group-hover:opacity-100 hover:scale-110 disabled:opacity-70 disabled:group-hover:opacity-70 ${savedPlaylists.has(p.id) ? "bg-accent text-white" : "bg-black/80 text-white hover:bg-accent"}`}
                              title={savedPlaylists.has(p.id) ? "Remove from library" : "Save to my library"}
                            >
                              {savingPlaylist.has(p.id) ? (
                                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                              ) : savedPlaylists.has(p.id) ? (
                                <Bookmark className="h-4 w-4 fill-current" />
                              ) : (
                                <BookmarkPlus className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {/* Messages */}
                  <div className="flex-1 overflow-y-auto px-4 py-4">
                    {loadingMessages ? (
                      <div className="flex justify-center py-16">
                        <div className="h-6 w-6 animate-spin rounded-full border-2 border-muted border-t-accent" />
                      </div>
                    ) : messages.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-full text-center">
                        <p className="text-sm text-muted-foreground">No messages yet. Say hi!</p>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1">
                        {messages.map((msg, i) => {
                          const prevMsg = messages[i - 1];
                          const showSender = !prevMsg || prevMsg.senderId !== msg.senderId ||
                            new Date(msg.createdAt).getTime() - new Date(prevMsg.createdAt).getTime() > 300000;
                          const showDate = !prevMsg || new Date(msg.createdAt).toDateString() !== new Date(prevMsg.createdAt).toDateString();
                          return (
                            <div key={msg.id}>
                              {showDate && (
                                <div className="flex justify-center my-4">
                                  <span className="text-[10px] text-muted-foreground bg-surface px-3 py-1 rounded-full">
                                    {new Date(msg.createdAt).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}
                                  </span>
                                </div>
                              )}
                              <MessageBubble msg={msg} showSender={showSender} />
                            </div>
                          );
                        })}
                        <div ref={messagesEndRef} />
                      </div>
                    )}
                  </div>

                  {/* Input */}
                  <form onSubmit={sendMessage} className="shrink-0 border-t border-border px-4 py-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Type a message..."
                        className="flex-1 rounded-xl ring-1 ring-border bg-surface py-2.5 px-4 text-sm text-foreground placeholder:text-muted outline-none transition-all focus:ring-accent"
                        autoFocus
                      />
                      <button
                        type="submit"
                        disabled={!input.trim() || sending}
                        className="rounded-xl bg-accent p-2.5 text-white transition-opacity hover:opacity-90 disabled:opacity-30"
                      >
                        <Send className="h-4 w-4" />
                      </button>
                    </div>
                  </form>
                </>
              )}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-surface ring-1 ring-border">
                <MessageCircle className="h-8 w-8 text-muted" />
              </div>
              <p className="text-sm font-medium">Select a friend to chat</p>
              <p className="mt-1.5 text-xs text-muted-foreground">Pick someone from the list or search for new users</p>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function MessageBubble({ msg, showSender }: { msg: MessageData; showSender: boolean }) {
  return (
    <div className={`flex gap-2.5 ${showSender ? "mt-3" : "mt-0.5"}`}>
      <div className="w-7 shrink-0">
        {showSender && (
          msg.sender.image ? (
            <img src={msg.sender.image} alt="" className="h-7 w-7 rounded-full ring-1 ring-border" referrerPolicy="no-referrer" />
          ) : (
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-hover ring-1 ring-border text-muted">
              <User className="h-3.5 w-3.5" />
            </div>
          )
        )}
      </div>
      <div className="min-w-0 flex-1">
        {showSender && (
          <div className="flex items-baseline gap-2 mb-0.5">
            <span className="text-xs font-semibold">{msg.sender.name ?? "Unknown"}</span>
            <span className="text-[10px] text-muted-foreground">
              {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
        )}
        <p className="text-sm text-foreground/90 leading-relaxed break-words">{msg.content}</p>
      </div>
    </div>
  );
}
