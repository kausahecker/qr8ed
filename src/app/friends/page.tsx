"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import {
  Search, X, User, Users, Send, ArrowLeft, UserPlus,
  ChevronDown, MessageCircle, Bell, Music, Check, Library,
  Plus, Smile, Disc3, Mic2, UserCheck, Clock,
} from "lucide-react";
import AppShell from "@/components/app-shell";
import { toast } from "sonner";

function ChatVinyl({ image, size }: { image?: string; size: number }) {
  return (
    <div
      className="relative rounded-full shrink-0"
      style={{
        width: size, height: size,
        background: `
          radial-gradient(circle at center, transparent 36%, #18181b 37%, #18181b 38%, transparent 39%),
          radial-gradient(circle at center, transparent 52%, #1f1f23 52.5%, #1f1f23 53%, transparent 53.5%),
          radial-gradient(circle at center, transparent 68%, #18181b 68.5%, #18181b 69%, transparent 69.5%),
          radial-gradient(circle at center, transparent 84%, #1f1f23 84.5%, #1f1f23 85%, transparent 85.5%),
          radial-gradient(circle, #111113 98%, #09090b 100%)
        `,
        boxShadow: "0 0 0 1px #1f1f23",
      }}
    >
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="rounded-full overflow-hidden ring-1 ring-[#2a2a2e]" style={{ width: size * 0.42, height: size * 0.42 }}>
          {image ? <img src={image} alt="" className="h-full w-full object-cover" /> : <div className="h-full w-full bg-surface flex items-center justify-center"><Music className="h-3 w-3 text-muted" /></div>}
        </div>
      </div>
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-1 w-1 rounded-full bg-background ring-1 ring-[#2a2a2e]" />
    </div>
  );
}

function ChatCassette({ image, size }: { image?: string; size: number }) {
  const h = size * 0.625;
  return (
    <div
      className="relative overflow-hidden rounded-md shrink-0"
      style={{
        width: size, height: h,
        background: "linear-gradient(180deg, #1c1c20 0%, #141418 50%, #1a1710 100%)",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06), inset 0 -1px 0 rgba(0,0,0,0.4), 0 1px 6px rgba(0,0,0,0.5)",
        border: "1px solid rgba(255,255,255,0.05)",
      }}
    >
      {/* Label strip */}
      <div
        className="absolute z-10 overflow-hidden"
        style={{
          top: "6%", left: "10%", right: "10%", height: "30%",
          borderRadius: "2px",
          background: "linear-gradient(135deg, #6b4c9a 0%, #8b5fbf 50%, #6b4c9a 100%)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12), 0 1px 2px rgba(0,0,0,0.3)",
        }}
      >
        <div className="absolute inset-0 flex items-center px-[6%] gap-[4%]">
          <div className="shrink-0 overflow-hidden rounded-sm" style={{ width: "22%", height: "76%", border: "1px solid rgba(255,255,255,0.12)" }}>
            {image ? <img src={image} alt="" className="h-full w-full object-cover" /> : <div className="h-full w-full bg-black/30 flex items-center justify-center"><Music className="h-2 w-2 text-white/40" /></div>}
          </div>
        </div>
      </div>
      {/* Tape window */}
      <div
        className="absolute overflow-hidden"
        style={{
          top: "40%", left: "14%", right: "14%", height: "34%",
          borderRadius: "3px",
          background: "linear-gradient(180deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.03) 50%, rgba(255,255,255,0.05) 100%)",
          boxShadow: "inset 0 1px 3px rgba(0,0,0,0.6)",
          border: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        {/* Left reel */}
        <div className="absolute rounded-full" style={{ top: "8%", left: "5%", width: "40%", height: "84%" }}>
          <div className="absolute inset-[8%] rounded-full" style={{ background: "radial-gradient(circle, transparent 32%, #2a1a0a 33%, #3d2810 55%, #2a1a0a 56%, transparent 57%)", opacity: 0.7 }} />
          <div className="absolute inset-[24%] rounded-full" style={{ background: "radial-gradient(circle, #0a0a0a 20%, #1a1a1e 22%, #252528 45%, #1a1a1e 65%, #252528 85%, #1a1a1e 100%)" }}>
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[16%] w-[16%] rounded-full bg-[#0a0a0a] ring-1 ring-white/[0.06]" />
          </div>
        </div>
        {/* Right reel */}
        <div className="absolute rounded-full" style={{ top: "8%", right: "5%", width: "40%", height: "84%" }}>
          <div className="absolute inset-[16%] rounded-full" style={{ background: "radial-gradient(circle, transparent 38%, #2a1a0a 39%, #3d2810 50%, #2a1a0a 51%, transparent 52%)", opacity: 0.7 }} />
          <div className="absolute inset-[24%] rounded-full" style={{ background: "radial-gradient(circle, #0a0a0a 20%, #1a1a1e 22%, #252528 45%, #1a1a1e 65%, #252528 85%, #1a1a1e 100%)" }}>
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[16%] w-[16%] rounded-full bg-[#0a0a0a] ring-1 ring-white/[0.06]" />
          </div>
        </div>
        {/* Tape path */}
        <div className="absolute" style={{ top: "46%", left: "26%", right: "26%", height: "1px", background: "linear-gradient(90deg, transparent 0%, #3d2810 10%, #4a3015 50%, #3d2810 90%, transparent 100%)" }} />
      </div>
    </div>
  );
}

function ChatReleaseSleeve({ image, size }: { image?: string; size: number }) {
  return (
    <div className="relative shrink-0" style={{ width: size + 10, height: size }}>
      {/* Vinyl disc behind */}
      <div
        className="absolute top-0 rounded-full"
        style={{
          left: 6, width: size, height: size,
          background: `
            radial-gradient(circle at center, transparent 28%, #1a1a1d 28.5%, transparent 29%, transparent 48%, #1a1a1d 48.5%, transparent 49%, transparent 78%, #1a1a1d 78.5%, transparent 79%),
            radial-gradient(circle at center, #111113 27%, #0d0d0f 100%)
          `,
        }}
      >
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="h-[36%] w-[36%] rounded-full overflow-hidden ring-1 ring-white/10">
            {image ? <img src={image} alt="" className="h-full w-full object-cover" /> : <div className="h-full w-full bg-surface" />}
          </div>
        </div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-1 w-1 rounded-full bg-background ring-1 ring-white/20" />
      </div>
      {/* Sleeve on top */}
      <div className="relative rounded-md overflow-hidden ring-1 ring-border shadow-lg z-10" style={{ width: size, height: size }}>
        {image ? <img src={image} alt="" className="h-full w-full object-cover" /> : <div className="h-full w-full bg-surface flex items-center justify-center"><Disc3 className="h-5 w-5 text-muted opacity-40" /></div>}
      </div>
    </div>
  );
}

function ChatEntityVisual({ type, image, size = 48 }: { type: string; image?: string; size?: number }) {
  if (type === "track") return <ChatVinyl image={image} size={size} />;
  if (type === "release") return <ChatReleaseSleeve image={image} size={size} />;
  if (type === "playlist") return <ChatCassette image={image} size={size * 1.4} />;
  if (type === "artist") return image
    ? <img src={image} alt="" className="rounded-full ring-1 ring-border shrink-0" style={{ width: size, height: size }} />
    : <div className="rounded-full bg-surface-hover ring-1 ring-border flex items-center justify-center text-muted shrink-0" style={{ width: size, height: size }}><Mic2 className="h-5 w-5" /></div>;
  return null;
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 200);
}

function titleCase(s: string) {
  return s === s.toLowerCase() ? s.replace(/\b\w/g, c => c.toUpperCase()) : s;
}

function primaryArtist(name: string): string {
  return name.split(/\s*(?:&(?!\s*the\b)|,|\bfeat\.?\b|\bft\.?\b|\bfeaturing\b)\s*/i)[0].trim();
}

type UserInfo = { id: string; name: string | null; image: string | null };
type MessageData = {
  id: string; content: string; createdAt: string; sender: UserInfo; senderId: string;
  entityType?: string | null; entityId?: string | null; entityName?: string | null;
  entityImage?: string | null; entityArtist?: string | null;
};
type ConversationData = {
  id: string; isGroup: boolean; name: string; image: string | null;
  members: UserInfo[];
  lastMessage: { content: string; senderName: string | null; createdAt: string; senderId: string; entityType?: string | null; entityName?: string | null } | null;
  unread: boolean;
};
type EntityAttachment = { type: "track" | "artist" | "release" | "snippet" | "playlist"; id: string; name: string; image?: string; artist?: string };
type SpotifySearchResult = { id: string; name: string; artist?: string; image?: string; release?: string };
type TrackInfo = { name: string; artist: string; release?: string; image?: string };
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

const EMOJI_CATEGORIES: { label: string; emojis: string[] }[] = [
  { label: "Smileys", emojis: ["😀","😂","🥹","😍","🤩","😎","🥳","😭","😤","🤔","🫡","🤯","🥺","😈","💀","🤡","👻","🫠"] },
  { label: "Gestures", emojis: ["👍","👎","👏","🙌","🤝","✌️","🤘","🫶","💪","🫰","👋","🤙","🖤","❤️","🔥","⭐","✨","💯"] },
  { label: "Music", emojis: ["🎵","🎶","🎤","🎧","🎸","🥁","🎹","🎺","🎻","📀","💿","🔊","🎼","🎷","🪗","🪘","📻","🎙️"] },
  { label: "Objects", emojis: ["🎉","🎊","💎","🏆","🎯","🚀","💡","📱","💻","🎮","📸","🍕","🍺","☕","🌈","🌟","🎁","💫"] },
];

export function FriendsContent() {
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
  const [showGroupCreate, setShowGroupCreate] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupSelected, setGroupSelected] = useState<Set<string>>(new Set());
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showEntitySearch, setShowEntitySearch] = useState(false);
  const [entityQuery, setEntityQuery] = useState("");
  const [entityResults, setEntityResults] = useState<{ tracks: SpotifySearchResult[]; artists: SpotifySearchResult[]; releases: SpotifySearchResult[]; playlists: SpotifySearchResult[] }>({ tracks: [], artists: [], releases: [], playlists: [] });
  const [entitySearching, setEntitySearching] = useState(false);
  const [pendingEntity, setPendingEntity] = useState<EntityAttachment | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval>>(undefined);
  const activeConvRef = useRef<string | null>(null);
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const entitySearchTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const requestsRef = useRef<HTMLDivElement>(null);
  const emojiRef = useRef<HTMLDivElement>(null);
  const entityRef = useRef<HTMLDivElement>(null);

  useEffect(() => { activeConvRef.current = activeConv; }, [activeConv]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (requestsRef.current && !requestsRef.current.contains(e.target as Node)) setRequestsOpen(false);
      if (emojiRef.current && !emojiRef.current.contains(e.target as Node)) setShowEmojiPicker(false);
      if (entityRef.current && !entityRef.current.contains(e.target as Node)) setShowEntitySearch(false);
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
    if ((!input.trim() && !pendingEntity) || !activeConv || sending) return;
    setSending(true);
    const content = input.trim();
    const entity = pendingEntity;
    setInput("");
    setPendingEntity(null);
    setShowEmojiPicker(false);
    try {
      const res = await fetch(`/api/chat/${activeConv}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          ...(entity && { entityType: entity.type, entityId: entity.id, entityName: entity.name, entityImage: entity.image, entityArtist: entity.artist }),
        }),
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

  async function createGroup() {
    if (!groupName.trim() || groupSelected.size < 1 || creatingGroup) return;
    setCreatingGroup(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userIds: [...groupSelected], isGroup: true, name: groupName.trim() }),
      });
      const d = await res.json();
      if (d.conversation) {
        setActiveConv(d.conversation.id);
        setActiveFriend(null);
        setShowGroupCreate(false);
        setGroupName("");
        setGroupSelected(new Set());
        loadAll();
      }
    } catch {}
    setCreatingGroup(false);
  }

  function searchEntities(q: string) {
    setEntityQuery(q);
    if (entitySearchTimeout.current) clearTimeout(entitySearchTimeout.current);
    if (q.trim().length < 2) { setEntityResults({ tracks: [], artists: [], releases: [], playlists: [] }); return; }
    setEntitySearching(true);
    entitySearchTimeout.current = setTimeout(() => {
      const encoded = encodeURIComponent(q.trim());
      fetch(`/api/spotify/search?q=${encoded}`)
        .then((r) => r.json())
        .then((d) => setEntityResults({
          tracks: (d.tracks ?? []).slice(0, 5),
          artists: (d.artists ?? []).slice(0, 3),
          releases: (d.releases ?? []).slice(0, 3),
          playlists: (d.playlists ?? []).slice(0, 3).map((p: { id: string; name: string; image?: string; owner?: string }) => ({ id: p.id, name: p.name, image: p.image, artist: p.owner })),
        }))
        .catch(() => setEntityResults({ tracks: [], artists: [], releases: [], playlists: [] }))
        .finally(() => setEntitySearching(false));
    }, 300);
  }

  function attachEntity(type: "track" | "artist" | "release" | "playlist", item: SpotifySearchResult) {
    setPendingEntity({ type, id: item.id, name: item.name, image: item.image, artist: item.artist });
    setShowEntitySearch(false);
    setEntityQuery("");
    setEntityResults({ tracks: [], artists: [], releases: [], playlists: [] });
  }

  async function openProfile(friend: UserInfo) {
    setShowProfile(true);
    setProfileLoading(true);
    setProfilePlaylists([]);
    try {
      const res = await fetch(`/api/users/${friend.id}/library`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setProfilePlaylists(d.playlists ?? []);
      }
    } catch {}
    setProfileLoading(false);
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
    const req = pending.find((p) => p.friendshipId === friendshipId);
    try {
      await fetch("/api/friends/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ friendshipId, action }),
      });
      if (action === "accept") toast(`You and ${req?.user.name ?? "them"} are now friends`);
      else toast("Request declined");
      loadAll();
    } catch { toast("Something went wrong"); }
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
              href={`/track/${slugify(`${act.track.artist}-${act.track.name}`)}?track=${encodeURIComponent(act.track.name)}&artist=${encodeURIComponent(act.track.artist)}${act.track.release ? `&release=${encodeURIComponent(act.track.release)}` : ""}`}
              className="hover:text-accent active:text-accent transition-colors"
              onClick={(e) => e.stopPropagation()}
            >
              {act.track.name}
            </Link>
            {" · "}
            {act.track.artist.split(/\s*(?:&(?!\s*the\b)|,|\bfeat\.?\b|\bft\.?\b|\bfeaturing\b)\s*/i).filter(Boolean).map((name, i, arr) => (
              <span key={name.trim()}>
                {i > 0 && (i === arr.length - 1 ? " & " : ", ")}
                <Link
                  href={`/artist/${slugify(name.trim())}?name=${encodeURIComponent(name.trim())}`}
                  className="hover:text-accent active:text-accent transition-colors"
                  onClick={(e) => e.stopPropagation()}
                >
                  {titleCase(name.trim())}
                </Link>
              </span>
            ))}
          </span>
        </span>
      );
    }
    if (act.lastPlayed) {
      return (
        <span className="truncate">
          <Link
            href={`/track/${slugify(`${act.lastPlayed.artist}-${act.lastPlayed.name}`)}?track=${encodeURIComponent(act.lastPlayed.name)}&artist=${encodeURIComponent(act.lastPlayed.artist)}${act.lastPlayed.release ? `&release=${encodeURIComponent(act.lastPlayed.release)}` : ""}`}
            className="hover:text-accent active:text-accent transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            {act.lastPlayed.name}
          </Link>
          {" · "}
          {act.lastPlayed.artist.split(/\s*(?:&(?!\s*the\b)|,|\bfeat\.?\b|\bft\.?\b|\bfeaturing\b)\s*/i).filter(Boolean).map((name, i, arr) => (
            <span key={name.trim()}>
              {i > 0 && (i === arr.length - 1 ? " & " : ", ")}
              <Link
                href={`/artist/${slugify(name.trim())}?name=${encodeURIComponent(name.trim())}`}
                className="hover:text-accent active:text-accent transition-colors"
                onClick={(e) => e.stopPropagation()}
              >
                {titleCase(name.trim())}
              </Link>
            </span>
          ))}
        </span>
      );
    }
    return <span className="text-muted">Not listening</span>;
  }

  const groupConversations = conversations.filter((c) => c.isGroup);

  const showSearch = searchQuery.trim().length >= 2;

  return (
    <>
      <div className="flex h-full">
        {/* Left panel — friend list */}
        <div className={`w-full sm:w-80 shrink-0 border-r border-border/60 flex flex-col ${activeConv ? "hidden sm:flex" : "flex"}`}>
          {/* Header with search + requests dropdown */}
          <div className="flex items-center gap-2 px-4 py-3 border-b border-border/60">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted pointer-events-none" />
              <input
                type="text"
                placeholder="Search users to add..."
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                className="w-full rounded-lg ring-1 ring-border bg-surface/80 py-2 pl-9 pr-8 text-sm text-foreground placeholder:text-muted outline-none transition-all focus:ring-accent"
              />
              {searchQuery && (
                <button onClick={() => { setSearchQuery(""); setSearchResults([]); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-foreground active:text-foreground">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              onClick={() => setShowGroupCreate(true)}
              className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground active:bg-surface-hover active:text-foreground press"
              title="New group chat"
            >
              <Plus className="h-5 w-5" />
            </button>
            {/* Notifications dropdown */}
            <div className="relative" ref={requestsRef}>
              <button
                onClick={() => setRequestsOpen(!requestsOpen)}
                className={`relative rounded-lg p-2 transition-colors press ${pending.length > 0 ? "text-accent hover:bg-accent/10 active:bg-accent/10" : "text-muted-foreground hover:bg-surface-hover hover:text-foreground active:bg-surface-hover active:text-foreground"}`}
              >
                <Bell className={`h-5 w-5 ${pending.length > 0 ? "animate-[wiggle_0.5s_ease-in-out]" : ""}`} />
                {pending.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-white">
                    {pending.length}
                  </span>
                )}
              </button>
              {requestsOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-80 rounded-2xl ring-1 ring-border/80 bg-surface shadow-2xl shadow-black/20 z-50 overflow-hidden">
                  {/* Header */}
                  <div className="px-4 py-3 border-b border-border/60 bg-gradient-to-r from-accent/5 to-transparent">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Bell className="h-3.5 w-3.5 text-accent" />
                        <p className="text-xs font-bold tracking-wide">Notifications</p>
                      </div>
                      {pending.length > 0 && (
                        <span className="text-[10px] font-medium text-accent bg-accent/10 rounded-full px-2 py-0.5">
                          {pending.length} new
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Incoming requests */}
                  {pending.length === 0 && outgoing.length === 0 ? (
                    <div className="px-4 py-10 text-center">
                      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-surface-hover ring-1 ring-border/50">
                        <UserCheck className="h-5 w-5 text-muted/40" />
                      </div>
                      <p className="text-sm font-medium text-muted-foreground">All caught up</p>
                      <p className="text-[11px] text-muted mt-0.5">No pending friend requests</p>
                    </div>
                  ) : (
                    <>
                      {pending.length > 0 && (
                        <div className="max-h-72 overflow-y-auto">
                          {pending.map((p) => (
                            <div key={p.friendshipId} className="px-4 py-3 hover:bg-white/[0.02] active:bg-white/[0.02] transition-colors border-b border-border/30 last:border-0">
                              <div className="flex items-start gap-3">
                                <div className="relative shrink-0">
                                  {p.user.image ? (
                                    <img src={p.user.image} alt="" className="h-10 w-10 rounded-full ring-2 ring-accent/20 shadow-sm" referrerPolicy="no-referrer" />
                                  ) : (
                                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent/10 ring-2 ring-accent/20 text-accent">
                                      <User className="h-4 w-4" />
                                    </div>
                                  )}
                                  <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-white ring-2 ring-surface">
                                    <UserPlus className="h-2.5 w-2.5" />
                                  </span>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-semibold truncate">{p.user.name ?? "Unknown"}</p>
                                  <p className="text-[11px] text-muted-foreground mt-0.5">Wants to be your friend</p>
                                  <div className="flex items-center gap-1 mt-0.5">
                                    <Clock className="h-2.5 w-2.5 text-muted/50" />
                                    <span className="text-[10px] text-muted/50">{formatTime(p.createdAt)}</span>
                                  </div>
                                  <div className="flex items-center gap-2 mt-2.5">
                                    <button
                                      onClick={() => respond(p.friendshipId, "accept")}
                                      disabled={actionLoading.has(p.friendshipId)}
                                      className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-[11px] font-semibold text-white hover:brightness-110 active:brightness-110 active:scale-[0.98] transition-all disabled:opacity-50 press"
                                    >
                                      {actionLoading.has(p.friendshipId) ? (
                                        <div className="h-3 w-3 animate-spin rounded-full border-1.5 border-white/40 border-t-white" />
                                      ) : (
                                        <Check className="h-3 w-3" />
                                      )}
                                      Accept
                                    </button>
                                    <button
                                      onClick={() => respond(p.friendshipId, "reject")}
                                      disabled={actionLoading.has(p.friendshipId)}
                                      className="rounded-lg ring-1 ring-border px-3 py-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-white/[0.04] active:text-foreground active:bg-white/[0.04] active:scale-[0.98] transition-all disabled:opacity-50 press"
                                    >
                                      Decline
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Outgoing requests */}
                      {outgoing.length > 0 && (
                        <>
                          <div className="border-t border-border/60 px-4 py-2 bg-white/[0.01]">
                            <p className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-widest">Sent requests</p>
                          </div>
                          <div className="max-h-36 overflow-y-auto">
                            {outgoing.map((u) => (
                              <div key={u.id} className="flex items-center gap-3 px-4 py-2.5 border-b border-border/20 last:border-0">
                                {u.image ? (
                                  <img src={u.image} alt="" className="h-8 w-8 rounded-full ring-1 ring-border/50 opacity-60" referrerPolicy="no-referrer" />
                                ) : (
                                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-hover ring-1 ring-border/50 text-muted opacity-60">
                                    <User className="h-3.5 w-3.5" />
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-medium truncate text-muted-foreground">{u.name ?? "Unknown"}</p>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <div className="h-1.5 w-1.5 rounded-full bg-amber-400/60 animate-pulse" />
                                  <span className="text-[10px] text-muted-foreground/60 font-medium">Pending</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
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
                        className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-hover active:bg-surface-hover cursor-pointer"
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
                            className="rounded-lg bg-accent px-3 py-1.5 text-[11px] font-medium text-white hover:opacity-90 active:opacity-90 disabled:opacity-50 shrink-0 press"
                          >
                            Accept
                          </button>
                        ) : (
                          <button
                            onClick={(e) => { e.stopPropagation(); sendRequest(u.id); }}
                            disabled={actionLoading.has(u.id)}
                            className="rounded-lg ring-1 ring-accent/50 px-3 py-1.5 text-[11px] font-medium text-accent hover:bg-accent/10 active:bg-accent/10 disabled:opacity-50 shrink-0 flex items-center gap-1 press"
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
                  <p className="text-sm font-medium tracking-tight">No friends yet</p>
                  <p className="mt-1.5 text-xs text-muted-foreground max-w-xs">Search for users above to add friends and start chatting</p>
                </div>
              ) : (
                <div>
                  {groupConversations.length > 0 && (
                    <>
                      <div className="px-4 pt-3 pb-1">
                        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Groups</p>
                      </div>
                      {groupConversations.map((gc) => (
                        <button
                          key={gc.id}
                          onClick={() => { setActiveConv(gc.id); setActiveFriend(null); setShowProfile(false); }}
                          className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-hover active:bg-surface-hover ${activeConv === gc.id ? "bg-surface-hover" : ""}`}
                        >
                          <div className="relative shrink-0">
                            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-accent/10 ring-1 ring-accent/30 text-accent">
                              <Users className="h-5 w-5" />
                            </div>
                            {gc.unread && <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-accent border-2 border-background" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between">
                              <p className={`text-sm truncate ${gc.unread ? "font-semibold" : "font-medium"}`}>{gc.name}</p>
                              {gc.lastMessage && <span className="text-[10px] text-muted-foreground shrink-0 ml-2">{formatTime(gc.lastMessage.createdAt)}</span>}
                            </div>
                            <p className="text-xs text-muted-foreground truncate mt-0.5">
                              {gc.lastMessage ? (
                                gc.lastMessage.entityType ? `${gc.lastMessage.senderName}: shared a ${gc.lastMessage.entityType}` : `${gc.lastMessage.senderName}: ${gc.lastMessage.content}`
                              ) : `${gc.members.length} members`}
                            </p>
                          </div>
                        </button>
                      ))}
                      <div className="px-4 pt-3 pb-1">
                        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Friends</p>
                      </div>
                    </>
                  )}
                  {friendEntries.map((entry) => (
                    <button
                      key={entry.user.id}
                      onClick={() => openChat(entry.user, entry.conversationId)}
                      className={`w-full flex items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-hover active:bg-surface-hover ${activeConv && entry.conversationId === activeConv ? "bg-surface-hover" : ""}`}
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
                          {entry.lastMessage?.entityType
                            ? `Shared a ${entry.lastMessage.entityType}`
                            : getActivityLine(entry.activity)}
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
          {activeConv && (activeFriend || conversations.find((c) => c.id === activeConv)?.isGroup) ? (
            <>
              {/* Chat header */}
              <div className="flex items-center gap-3 px-4 py-3 border-b border-border/60 shrink-0">
                <button onClick={() => { if (showProfile) { setShowProfile(false); } else { setActiveConv(null); setActiveFriend(null); setShowProfile(false); } }} className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground active:text-foreground transition-colors sm:hidden press">
                  <ArrowLeft className="h-5 w-5" />
                </button>
                {(() => {
                  const conv = conversations.find((c) => c.id === activeConv);
                  if (conv?.isGroup) {
                    return (
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/10 ring-1 ring-accent/30 text-accent shrink-0">
                          <Users className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold">{conv.name}</p>
                          <p className="text-[11px] text-muted-foreground truncate">{conv.members.length + 1} members</p>
                        </div>
                      </div>
                    );
                  }
                  if (!activeFriend) return null;
                  return (
                    <Link
                      href={`/user/${activeFriend.id}`}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left hover:opacity-80 active:opacity-80 transition-opacity"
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
                                {act.track.name} · {titleCase(act.track.artist)}
                              </p>
                            );
                          }
                          return null;
                        })()}
                      </div>
                    </Link>
                  );
                })()}
                {activeFriend && !showProfile && (
                  <Link
                    href={`/user/${activeFriend.id}`}
                    className="rounded-lg p-2 text-muted-foreground hover:text-foreground hover:bg-surface-hover active:text-foreground active:bg-surface-hover transition-colors shrink-0 press"
                    title={`View ${activeFriend.name}'s profile`}
                  >
                    <Library className="h-4.5 w-4.5" />
                  </Link>
                )}
              </div>

              {showProfile && activeFriend ? (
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
                            Listening to {act.track.name} by {titleCase(act.track.artist)}
                          </p>
                        );
                      }
                      if (act?.lastPlayed) {
                        return (
                          <p className="mt-1 text-xs text-muted-foreground">
                            Last played {act.lastPlayed.name} by {titleCase(act.lastPlayed.artist)}
                          </p>
                        );
                      }
                      return <p className="mt-1 text-xs text-muted-foreground">Not listening</p>;
                    })()}
                    <button
                      onClick={() => setShowProfile(false)}
                      className="mt-4 flex items-center gap-1.5 rounded-lg ring-1 ring-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-surface-hover active:text-foreground active:bg-surface-hover transition-colors press"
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
                              <div className="relative aspect-square overflow-hidden rounded-xl bg-surface ring-1 ring-border transition-all duration-200 group-hover:ring-accent/30 group-active:ring-accent/30 group-hover:shadow-lg group-active:shadow-lg group-hover:shadow-accent/5 group-active:shadow-accent/5">
                                {p.image ? (
                                  <>
                                    <img src={p.image} alt="" className="absolute inset-0 h-full w-full object-cover scale-110 blur-2xl saturate-150 opacity-80" />
                                    <img src={p.image} alt="" className="relative h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 group-active:scale-105" />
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
                              <p className="mt-2 truncate text-xs font-medium transition-colors group-hover:text-accent group-active:text-accent">{p.name}</p>
                              <p className="truncate text-[10px] text-muted">{p.tracks} track{p.tracks !== 1 && "s"}</p>
                            </Link>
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
                        <MessageCircle className="h-10 w-10 text-muted-foreground/30 mb-3" />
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
                  <div className="shrink-0 border-t border-border">
                    {pendingEntity && (
                      <div className="px-4 pt-3 pb-1">
                        <div className="flex items-center gap-3 rounded-xl bg-surface ring-1 ring-border p-2.5">
                          <ChatEntityVisual type={pendingEntity.type} image={pendingEntity.image} size={40} />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium truncate">{pendingEntity.name}</p>
                            {pendingEntity.artist && <p className="text-[10px] text-muted-foreground truncate">{pendingEntity.artist}</p>}
                            <p className="text-[10px] text-accent capitalize">{pendingEntity.type}</p>
                          </div>
                          <button onClick={() => setPendingEntity(null)} className="rounded-lg p-1 text-muted-foreground hover:text-foreground active:text-foreground shrink-0">
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                    <form onSubmit={sendMessage} className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {/* Entity attachment button */}
                        <div className="relative" ref={entityRef}>
                          <button
                            type="button"
                            onClick={() => { setShowEntitySearch(!showEntitySearch); setShowEmojiPicker(false); }}
                            className={`rounded-xl p-2.5 transition-colors press ${showEntitySearch ? "bg-accent/10 text-accent" : "text-muted-foreground hover:text-foreground hover:bg-surface-hover active:text-foreground active:bg-surface-hover"}`}
                            title="Share music"
                          >
                            <Music className="h-4 w-4" />
                          </button>
                          {showEntitySearch && (
                            <div className="absolute bottom-full left-0 mb-2 w-80 rounded-xl ring-1 ring-border/80 bg-surface shadow-xl z-50 overflow-hidden">
                              <div className="p-3 border-b border-border">
                                <div className="relative">
                                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted pointer-events-none" />
                                  <input
                                    type="text"
                                    placeholder="Search tracks, artists, releases, playlists..."
                                    value={entityQuery}
                                    onChange={(e) => searchEntities(e.target.value)}
                                    className="w-full rounded-lg ring-1 ring-border bg-background py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted outline-none focus:ring-accent"
                                    autoFocus
                                  />
                                </div>
                              </div>
                              <div className="max-h-72 overflow-y-auto">
                                {entitySearching && <div className="flex justify-center py-6"><div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" /></div>}
                                {!entitySearching && entityQuery.trim().length >= 2 && entityResults.tracks.length === 0 && entityResults.artists.length === 0 && entityResults.releases.length === 0 && entityResults.playlists.length === 0 && (
                                  <div className="px-3 py-6 text-center text-xs text-muted-foreground">No results</div>
                                )}
                                {entityResults.tracks.length > 0 && (
                                  <>
                                    <div className="px-3 pt-2 pb-1"><p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Tracks</p></div>
                                    {entityResults.tracks.map((t) => (
                                      <button key={t.id} type="button" onClick={() => attachEntity("track", t)} className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-surface-hover active:bg-surface-hover transition-colors">
                                        <ChatVinyl image={t.image} size={36} />
                                        <div className="min-w-0 flex-1">
                                          <p className="text-xs font-medium truncate">{t.name}</p>
                                          <p className="text-[10px] text-muted-foreground truncate">{t.artist}</p>
                                        </div>
                                      </button>
                                    ))}
                                  </>
                                )}
                                {entityResults.artists.length > 0 && (
                                  <>
                                    <div className="px-3 pt-2 pb-1"><p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Artists</p></div>
                                    {entityResults.artists.map((a) => (
                                      <button key={a.id} type="button" onClick={() => attachEntity("artist", a)} className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-surface-hover active:bg-surface-hover transition-colors">
                                        <ChatEntityVisual type="artist" image={a.image} size={36} />
                                        <p className="text-xs font-medium truncate">{a.name}</p>
                                      </button>
                                    ))}
                                  </>
                                )}
                                {entityResults.releases.length > 0 && (
                                  <>
                                    <div className="px-3 pt-2 pb-1"><p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Releases</p></div>
                                    {entityResults.releases.map((a) => (
                                      <button key={a.id} type="button" onClick={() => attachEntity("release", a)} className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-surface-hover active:bg-surface-hover transition-colors">
                                        <ChatReleaseSleeve image={a.image} size={36} />
                                        <div className="min-w-0 flex-1">
                                          <p className="text-xs font-medium truncate">{a.name}</p>
                                          <p className="text-[10px] text-muted-foreground truncate">{a.artist}</p>
                                        </div>
                                      </button>
                                    ))}
                                  </>
                                )}
                                {entityResults.playlists.length > 0 && (
                                  <>
                                    <div className="px-3 pt-2 pb-1"><p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Playlists</p></div>
                                    {entityResults.playlists.map((p) => (
                                      <button key={p.id} type="button" onClick={() => attachEntity("playlist", p)} className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-surface-hover active:bg-surface-hover transition-colors">
                                        <ChatCassette image={p.image} size={56} />
                                        <div className="min-w-0 flex-1">
                                          <p className="text-xs font-medium truncate">{p.name}</p>
                                          {p.artist && <p className="text-[10px] text-muted-foreground truncate">{p.artist}</p>}
                                        </div>
                                      </button>
                                    ))}
                                  </>
                                )}
                                {entityQuery.trim().length < 2 && (
                                  <div className="px-3 py-6 text-center text-xs text-muted-foreground">Search for music to share</div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>

                        <input
                          type="text"
                          value={input}
                          onChange={(e) => setInput(e.target.value)}
                          placeholder={pendingEntity ? "Add a message (optional)..." : "Type a message..."}
                          className="flex-1 rounded-xl ring-1 ring-border bg-surface py-2.5 px-4 text-sm text-foreground placeholder:text-muted outline-none transition-all focus:ring-accent"
                          autoFocus
                        />

                        {/* Emoji picker */}
                        <div className="relative" ref={emojiRef}>
                          <button
                            type="button"
                            onClick={() => { setShowEmojiPicker(!showEmojiPicker); setShowEntitySearch(false); }}
                            className={`rounded-xl p-2.5 transition-colors press ${showEmojiPicker ? "bg-accent/10 text-accent" : "text-muted-foreground hover:text-foreground hover:bg-surface-hover active:text-foreground active:bg-surface-hover"}`}
                            title="Emoji"
                          >
                            <Smile className="h-4 w-4" />
                          </button>
                          {showEmojiPicker && (
                            <div className="absolute bottom-full right-0 mb-2 w-72 rounded-xl ring-1 ring-border/80 bg-surface shadow-xl z-50 overflow-hidden">
                              <div className="max-h-64 overflow-y-auto p-2">
                                {EMOJI_CATEGORIES.map((cat) => (
                                  <div key={cat.label}>
                                    <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-1 pt-2 pb-1">{cat.label}</p>
                                    <div className="grid grid-cols-9 gap-0.5">
                                      {cat.emojis.map((emoji) => (
                                        <button
                                          key={emoji}
                                          type="button"
                                          onClick={() => setInput((prev) => prev + emoji)}
                                          className="flex h-8 w-8 items-center justify-center rounded-lg text-lg hover:bg-surface-hover active:bg-surface-hover transition-colors"
                                        >
                                          {emoji}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        <button
                          type="submit"
                          disabled={(!input.trim() && !pendingEntity) || sending}
                          className="rounded-xl bg-accent p-2.5 text-white transition-opacity hover:opacity-90 active:opacity-90 disabled:opacity-30 press"
                        >
                          <Send className="h-4 w-4" />
                        </button>
                      </div>
                    </form>
                  </div>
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

      {/* Group creation modal */}
      {showGroupCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowGroupCreate(false)}>
          <div className="w-full max-w-md mx-4 rounded-2xl bg-surface ring-1 ring-border shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h2 className="text-sm font-semibold">New Group Chat</h2>
              <button onClick={() => setShowGroupCreate(false)} className="rounded-lg p-1 text-muted-foreground hover:text-foreground active:text-foreground"><X className="h-4 w-4" /></button>
            </div>
            <div className="px-5 py-4 space-y-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Group Name</label>
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Enter group name..."
                  className="mt-1.5 w-full rounded-xl ring-1 ring-border bg-background py-2.5 px-4 text-sm text-foreground placeholder:text-muted outline-none focus:ring-accent"
                  autoFocus
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Select Friends ({groupSelected.size} selected)</label>
                <div className="mt-1.5 max-h-52 overflow-y-auto rounded-xl ring-1 ring-border divide-y divide-border">
                  {friends.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-muted-foreground">No friends to add</div>
                  ) : friends.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setGroupSelected((prev) => { const n = new Set(prev); if (n.has(f.id)) n.delete(f.id); else n.add(f.id); return n; })}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-hover active:bg-surface-hover ${groupSelected.has(f.id) ? "bg-accent/5" : ""}`}
                    >
                      <div className={`flex h-5 w-5 items-center justify-center rounded-md ring-1 shrink-0 transition-colors ${groupSelected.has(f.id) ? "bg-accent ring-accent text-white" : "ring-border"}`}>
                        {groupSelected.has(f.id) && <Check className="h-3 w-3" />}
                      </div>
                      {f.image ? (
                        <img src={f.image} alt="" className="h-8 w-8 rounded-full ring-1 ring-border shrink-0" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-hover ring-1 ring-border text-muted shrink-0"><User className="h-3.5 w-3.5" /></div>
                      )}
                      <p className="text-sm font-medium truncate">{f.name ?? "Unknown"}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-4 border-t border-border">
              <button onClick={() => setShowGroupCreate(false)} className="rounded-xl px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground active:text-foreground transition-colors press">Cancel</button>
              <button
                onClick={createGroup}
                disabled={!groupName.trim() || groupSelected.size < 1 || creatingGroup}
                className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 active:opacity-90 disabled:opacity-30 transition-opacity press"
              >
                {creatingGroup ? "Creating..." : "Create Group"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function FriendsPage() {
  return (
    <AppShell>
      <FriendsContent />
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
        {msg.entityType && msg.entityName && (
          <div className="mb-1.5 max-w-xs">
            <div className="flex items-center gap-3 rounded-xl bg-surface ring-1 ring-border p-2.5 hover:ring-accent/30 active:ring-accent/30 transition-colors cursor-pointer">
              <ChatEntityVisual type={msg.entityType} image={msg.entityImage ?? undefined} size={48} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold truncate">{msg.entityName}</p>
                {msg.entityArtist && <p className="text-[10px] text-muted-foreground truncate">{msg.entityArtist}</p>}
                <p className="text-[10px] text-accent capitalize font-medium">{msg.entityType}</p>
              </div>
            </div>
          </div>
        )}
        {msg.content && <p className="text-sm text-foreground/90 leading-relaxed break-words">{msg.content}</p>}
      </div>
    </div>
  );
}
