"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { Search, X, User, Users } from "lucide-react";
import AppShell from "@/components/app-shell";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 200);
}

type FriendUser = { id: string; name: string | null; image: string | null };
type PendingRequest = { friendshipId: string; user: FriendUser; createdAt: string };
type SearchResult = FriendUser & { friendship: { status: string; direction: "sent" | "received" } | null };
type TrackInfo = { name: string; artist: string; album?: string; image?: string; url?: string };
type FriendActivity = {
  user: FriendUser;
  playing: boolean;
  track?: TrackInfo;
  lastPlayed?: TrackInfo;
};

export default function FriendsPage() {
  const [friends, setFriends] = useState<FriendUser[]>([]);
  const [pending, setPending] = useState<PendingRequest[]>([]);
  const [outgoing, setOutgoing] = useState<FriendUser[]>([]);
  const [activity, setActivity] = useState<FriendActivity[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"activity" | "friends" | "requests">("activity");
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [actionLoading, setActionLoading] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadFriends();
    loadActivity();
    const interval = setInterval(loadActivity, 15000);
    return () => clearInterval(interval);
  }, []);

  function loadFriends() {
    fetch("/api/friends")
      .then((r) => r.json())
      .then((d) => {
        setFriends(d.friends ?? []);
        setPending(d.pending ?? []);
        setOutgoing(d.outgoing ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }

  function loadActivity() {
    fetch("/api/friends/activity")
      .then((r) => r.json())
      .then((d) => setActivity(d.activity ?? []))
      .catch(() => {});
  }

  function handleSearch(q: string) {
    setSearchQuery(q);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (q.trim().length < 2) {
      setSearchResults([]);
      return;
    }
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
      loadFriends();
      if (searchQuery.trim().length >= 2) {
        handleSearch(searchQuery);
      }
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
      loadFriends();
      loadActivity();
    } catch {}
    setActionLoading((s) => { const n = new Set(s); n.delete(friendshipId); return n; });
  }

  async function removeFriend(userId: string) {
    setActionLoading((s) => new Set(s).add(userId));
    try {
      await fetch("/api/friends/remove", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      loadFriends();
      setActivity((prev) => prev.filter((a) => a.user.id !== userId));
    } catch {}
    setActionLoading((s) => { const n = new Set(s); n.delete(userId); return n; });
  }

  const showSearch = searchQuery.trim().length >= 2;

  return (
    <AppShell>
      <div className="p-4 sm:p-6">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-baseline gap-3">
            <h2 className="text-xl font-bold tracking-tight">Friends</h2>
            {friends.length > 0 && (
              <span className="text-xs text-muted-foreground">{friends.length} friend{friends.length !== 1 && "s"}</span>
            )}
          </div>
          <div className="relative sm:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted pointer-events-none" />
            <input
              type="text"
              placeholder="Search users to add..."
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              className="w-full rounded-xl ring-1 ring-border bg-surface py-2 pl-9 pr-9 text-sm text-foreground placeholder:text-muted outline-none transition-all focus:ring-accent"
            />
            {searchQuery && (
              <button onClick={() => { setSearchQuery(""); setSearchResults([]); }} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground transition-colors">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {showSearch && (
          <div className="mb-6 rounded-xl ring-1 ring-border bg-surface overflow-hidden">
            <div className="border-b border-border px-4 py-2.5">
              <p className="text-xs font-medium text-muted-foreground">
                {searching ? "Searching..." : `${searchResults.length} result${searchResults.length !== 1 ? "s" : ""}`}
              </p>
            </div>
            {searchResults.length === 0 && !searching ? (
              <div className="px-4 py-8 text-center text-sm text-muted">No users found</div>
            ) : (
              <div className="divide-y divide-border">
                {searchResults.map((u) => (
                  <div key={u.id} className="flex items-center justify-between px-4 py-3 transition-colors hover:bg-surface-hover">
                    <div className="flex items-center gap-3">
                      {u.image ? (
                        <img src={u.image} alt="" className="h-9 w-9 rounded-full ring-1 ring-border" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-hover ring-1 ring-border text-muted">
                          <User className="h-4 w-4" />
                        </div>
                      )}
                      <p className="text-sm font-medium">{u.name ?? "Unknown"}</p>
                    </div>
                    {u.friendship?.status === "accepted" ? (
                      <span className="text-xs text-muted-foreground">Already friends</span>
                    ) : u.friendship?.status === "pending" && u.friendship.direction === "sent" ? (
                      <span className="text-xs text-muted-foreground">Request sent</span>
                    ) : u.friendship?.status === "pending" && u.friendship.direction === "received" ? (
                      <button
                        onClick={() => sendRequest(u.id)}
                        disabled={actionLoading.has(u.id)}
                        className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        Accept
                      </button>
                    ) : (
                      <button
                        onClick={() => sendRequest(u.id)}
                        disabled={actionLoading.has(u.id)}
                        className="rounded-lg ring-1 ring-accent/50 px-3.5 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent/10 disabled:opacity-50"
                      >
                        Add friend
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tabs */}
        <div className="mb-5 flex gap-1 rounded-xl ring-1 ring-border bg-surface/50 backdrop-blur p-1">
          {(["activity", "friends", "requests"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition-all ${tab === t ? "bg-background text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:text-foreground"}`}
            >
              {t === "activity" ? "Activity" : t === "friends" ? "Friends" : "Requests"}
              {t === "requests" && pending.length > 0 && (
                <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-white">
                  {pending.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-muted border-t-accent" />
          </div>
        ) : tab === "activity" ? (
          <ActivityTab activity={activity} friends={friends} />
        ) : tab === "friends" ? (
          <FriendsTab friends={friends} outgoing={outgoing} actionLoading={actionLoading} onRemove={removeFriend} />
        ) : (
          <RequestsTab pending={pending} actionLoading={actionLoading} onRespond={respond} />
        )}
      </div>
    </AppShell>
  );
}

function ActivityTab({ activity, friends }: { activity: FriendActivity[]; friends: FriendUser[] }) {
  if (friends.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-surface ring-1 ring-border">
          <Users className="h-8 w-8 text-muted" />
        </div>
        <p className="text-sm font-medium">No friends yet</p>
        <p className="mt-1.5 text-xs text-muted-foreground max-w-xs">Search for users above to add friends and see what they&apos;re listening to</p>
      </div>
    );
  }

  if (activity.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <p className="text-sm text-muted-foreground">Your friends aren&apos;t listening to anything right now</p>
      </div>
    );
  }

  const listening = activity.filter((a) => a.playing && a.track);
  const idle = activity.filter((a) => !a.playing);

  return (
    <div className="flex flex-col gap-6">
      {listening.length > 0 && (
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-[#1DB954]" />
            Listening now
          </h3>
          <div className="flex flex-col gap-2">
            {listening.map((a) => (
              <div key={a.user.id} className="flex items-center gap-3 rounded-xl ring-1 ring-border bg-surface p-3.5 transition-all hover:-translate-y-px hover:shadow-md hover:shadow-accent/5">
                <div className="relative shrink-0">
                  {a.user.image ? (
                    <img src={a.user.image} alt="" className="h-10 w-10 rounded-full ring-1 ring-border" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover ring-1 ring-border text-muted">
                      <User className="h-5 w-5" />
                    </div>
                  )}
                  <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1DB954] opacity-40" />
                    <span className="relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-surface bg-[#1DB954]" />
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{a.user.name}</p>
                  <div className="flex items-center gap-2">
                    {a.track?.image && (
                      <img src={a.track.image} alt="" className="h-5 w-5 rounded" />
                    )}
                    <p className="truncate text-xs text-muted-foreground">
                      {a.track?.name && (
                        <Link href={`/track/${slugify(`${a.track.artist}-${a.track.name}`)}?track=${encodeURIComponent(a.track.name)}&artist=${encodeURIComponent(a.track.artist)}${a.track.album ? `&album=${encodeURIComponent(a.track.album)}` : ""}`} className="hover:text-accent transition-colors">
                          {a.track.name}
                        </Link>
                      )}
                      {a.track?.artist && (
                        <span> &middot; <Link href={`/artist/${slugify(a.track.artist)}?name=${encodeURIComponent(a.track.artist)}`} className="hover:text-accent transition-colors">{a.track.artist}</Link></span>
                      )}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {idle.length > 0 && (
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-muted" />
            Recently played
          </h3>
          <div className="flex flex-col gap-2">
            {idle.map((a) => (
              <div key={a.user.id} className="flex items-center gap-3 rounded-xl ring-1 ring-border bg-surface p-3.5 opacity-60">
                <div className="relative shrink-0">
                  {a.user.image ? (
                    <img src={a.user.image} alt="" className="h-10 w-10 rounded-full ring-1 ring-border" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover ring-1 ring-border text-muted">
                      <User className="h-5 w-5" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{a.user.name}</p>
                  {a.lastPlayed ? (
                    <div className="flex items-center gap-2">
                      {a.lastPlayed.image && (
                        <img src={a.lastPlayed.image} alt="" className="h-5 w-5 rounded grayscale" />
                      )}
                      <p className="truncate text-xs text-muted-foreground">
                        <Link href={`/track/${slugify(`${a.lastPlayed.artist}-${a.lastPlayed.name}`)}?track=${encodeURIComponent(a.lastPlayed.name)}&artist=${encodeURIComponent(a.lastPlayed.artist)}${a.lastPlayed.album ? `&album=${encodeURIComponent(a.lastPlayed.album)}` : ""}`} className="hover:text-accent transition-colors">{a.lastPlayed.name}</Link>
                        {a.lastPlayed.artist && (
                          <span> · <Link href={`/artist/${slugify(a.lastPlayed.artist)}?name=${encodeURIComponent(a.lastPlayed.artist)}`} className="hover:text-accent transition-colors">{a.lastPlayed.artist}</Link></span>
                        )}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-muted">Not listening</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function FriendsTab({ friends, outgoing, actionLoading, onRemove }: {
  friends: FriendUser[];
  outgoing: FriendUser[];
  actionLoading: Set<string>;
  onRemove: (id: string) => void;
}) {
  if (friends.length === 0 && outgoing.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <p className="text-sm text-muted-foreground">No friends yet. Search for users above to get started.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {friends.length > 0 && (
        <div className="flex flex-col gap-2">
          {friends.map((f) => (
            <div key={f.id} className="flex items-center justify-between rounded-xl ring-1 ring-border bg-surface p-3.5">
              <div className="flex items-center gap-3">
                {f.image ? (
                  <img src={f.image} alt="" className="h-10 w-10 rounded-full ring-1 ring-border" referrerPolicy="no-referrer" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover ring-1 ring-border text-muted">
                    <User className="h-5 w-5" />
                  </div>
                )}
                <p className="text-sm font-medium">{f.name ?? "Unknown"}</p>
              </div>
              <button
                onClick={() => onRemove(f.id)}
                disabled={actionLoading.has(f.id)}
                className="rounded-lg ring-1 ring-border px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:ring-destructive/40 hover:text-destructive disabled:opacity-50"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      {outgoing.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-medium text-muted-foreground">Pending requests</h3>
          <div className="flex flex-col gap-2">
            {outgoing.map((u) => (
              <div key={u.id} className="flex items-center justify-between rounded-xl ring-1 ring-border bg-surface p-3.5 opacity-60">
                <div className="flex items-center gap-3">
                  {u.image ? (
                    <img src={u.image} alt="" className="h-10 w-10 rounded-full ring-1 ring-border" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover ring-1 ring-border text-muted">
                      <User className="h-5 w-5" />
                    </div>
                  )}
                  <p className="text-sm font-medium">{u.name ?? "Unknown"}</p>
                </div>
                <span className="text-xs text-muted-foreground">Waiting...</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function RequestsTab({ pending, actionLoading, onRespond }: {
  pending: PendingRequest[];
  actionLoading: Set<string>;
  onRespond: (id: string, action: "accept" | "reject") => void;
}) {
  if (pending.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <p className="text-sm text-muted-foreground">No pending friend requests</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {pending.map((p) => (
        <div key={p.friendshipId} className="flex items-center justify-between rounded-xl ring-1 ring-border bg-surface p-3.5">
          <div className="flex items-center gap-3">
            {p.user.image ? (
              <img src={p.user.image} alt="" className="h-10 w-10 rounded-full ring-1 ring-border" referrerPolicy="no-referrer" />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover ring-1 ring-border text-muted">
                <User className="h-5 w-5" />
              </div>
            )}
            <div>
              <p className="text-sm font-medium">{p.user.name ?? "Unknown"}</p>
              <p className="text-xs text-muted-foreground">Wants to be your friend</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onRespond(p.friendshipId, "accept")}
              disabled={actionLoading.has(p.friendshipId)}
              className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              Accept
            </button>
            <button
              onClick={() => onRespond(p.friendshipId, "reject")}
              disabled={actionLoading.has(p.friendshipId)}
              className="rounded-lg ring-1 ring-border px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground disabled:opacity-50"
            >
              Decline
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
