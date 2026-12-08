"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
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
              <h2 className="text-lg font-semibold">Friends</h2>
              {friends.length > 0 && (
                <span className="text-xs text-muted">{friends.length} friend{friends.length !== 1 && "s"}</span>
              )}
            </div>
            <div className="relative sm:w-64">
              <svg className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
              </svg>
              <input
                type="text"
                placeholder="Search users to add..."
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface py-1.5 pl-8 pr-3 text-sm text-foreground placeholder:text-muted outline-none transition-colors focus:border-accent"
              />
              {searchQuery && (
                <button onClick={() => { setSearchQuery(""); setSearchResults([]); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-foreground">
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {/* Search results dropdown */}
          {showSearch && (
            <div className="mb-6 rounded-xl border border-border bg-surface">
              <div className="border-b border-border px-4 py-2">
                <p className="text-xs font-medium text-muted">
                  {searching ? "Searching..." : `${searchResults.length} result${searchResults.length !== 1 ? "s" : ""}`}
                </p>
              </div>
              {searchResults.length === 0 && !searching ? (
                <div className="px-4 py-6 text-center text-sm text-muted">No users found</div>
              ) : (
                <div className="divide-y divide-border">
                  {searchResults.map((u) => (
                    <div key={u.id} className="flex items-center justify-between px-4 py-3">
                      <div className="flex items-center gap-3">
                        {u.image ? (
                          <img src={u.image} alt="" className="h-8 w-8 rounded-full" referrerPolicy="no-referrer" />
                        ) : (
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-hover text-muted">
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                            </svg>
                          </div>
                        )}
                        <p className="text-sm font-medium">{u.name ?? "Unknown"}</p>
                      </div>
                      {u.friendship?.status === "accepted" ? (
                        <span className="text-xs text-muted">Already friends</span>
                      ) : u.friendship?.status === "pending" && u.friendship.direction === "sent" ? (
                        <span className="text-xs text-muted">Request sent</span>
                      ) : u.friendship?.status === "pending" && u.friendship.direction === "received" ? (
                        <button
                          onClick={() => sendRequest(u.id)}
                          disabled={actionLoading.has(u.id)}
                          className="rounded-lg bg-accent px-3 py-1 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                        >
                          Accept
                        </button>
                      ) : (
                        <button
                          onClick={() => sendRequest(u.id)}
                          disabled={actionLoading.has(u.id)}
                          className="rounded-lg border border-accent px-3 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent/10 disabled:opacity-50"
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
          <div className="mb-4 flex gap-1 rounded-lg bg-surface p-1">
            {(["activity", "friends", "requests"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${tab === t ? "bg-background text-foreground shadow-sm" : "text-muted hover:text-foreground"}`}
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
            <div className="flex justify-center py-12">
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
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-surface">
          <svg className="h-8 w-8 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
            <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
          </svg>
        </div>
        <p className="text-sm font-medium">No friends yet</p>
        <p className="mt-1 text-xs text-muted">Search for users above to add friends and see what they&apos;re listening to</p>
      </div>
    );
  }

  if (activity.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-sm text-muted">Your friends aren&apos;t listening to anything right now</p>
      </div>
    );
  }

  const listening = activity.filter((a) => a.playing && a.track);
  const idle = activity.filter((a) => !a.playing);

  return (
    <div className="flex flex-col gap-6">
      {listening.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-medium text-muted">Listening now</h3>
          <div className="flex flex-col gap-2">
            {listening.map((a) => (
              <div key={a.user.id} className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3">
                <div className="relative shrink-0">
                  {a.user.image ? (
                    <img src={a.user.image} alt="" className="h-10 w-10 rounded-full" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover text-muted">
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                      </svg>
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
                    <p className="truncate text-xs text-muted">
                      {a.track?.name && (
                        <Link href={`/track/${slugify(`${a.track.artist}-${a.track.name}`)}?track=${encodeURIComponent(a.track.name)}&artist=${encodeURIComponent(a.track.artist)}${a.track.album ? `&album=${encodeURIComponent(a.track.album)}` : ""}`} className="hover:text-accent hover:underline">
                          {a.track.name}
                        </Link>
                      )}
                      {a.track?.artist && (
                        <span> &middot; <Link href={`/artist/${slugify(a.track.artist)}?name=${encodeURIComponent(a.track.artist)}`} className="hover:text-accent hover:underline">{a.track.artist}</Link></span>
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
          <h3 className="mb-3 text-sm font-medium text-muted">Recently played</h3>
          <div className="flex flex-col gap-2">
            {idle.map((a) => (
              <div key={a.user.id} className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3 opacity-60">
                <div className="relative shrink-0">
                  {a.user.image ? (
                    <img src={a.user.image} alt="" className="h-10 w-10 rounded-full" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover text-muted">
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                      </svg>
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
                      <p className="truncate text-xs text-muted">
                        <Link href={`/track/${slugify(`${a.lastPlayed.artist}-${a.lastPlayed.name}`)}?track=${encodeURIComponent(a.lastPlayed.name)}&artist=${encodeURIComponent(a.lastPlayed.artist)}${a.lastPlayed.album ? `&album=${encodeURIComponent(a.lastPlayed.album)}` : ""}`} className="hover:text-accent hover:underline">{a.lastPlayed.name}</Link>
                        {a.lastPlayed.artist && (
                          <span> · <Link href={`/artist/${slugify(a.lastPlayed.artist)}?name=${encodeURIComponent(a.lastPlayed.artist)}`} className="hover:text-accent hover:underline">{a.lastPlayed.artist}</Link></span>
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
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-sm text-muted">No friends yet. Search for users above to get started.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {friends.length > 0 && (
        <div className="flex flex-col gap-2">
          {friends.map((f) => (
            <div key={f.id} className="flex items-center justify-between rounded-xl border border-border bg-surface p-3">
              <div className="flex items-center gap-3">
                {f.image ? (
                  <img src={f.image} alt="" className="h-10 w-10 rounded-full" referrerPolicy="no-referrer" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover text-muted">
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                    </svg>
                  </div>
                )}
                <p className="text-sm font-medium">{f.name ?? "Unknown"}</p>
              </div>
              <button
                onClick={() => onRemove(f.id)}
                disabled={actionLoading.has(f.id)}
                className="rounded-lg border border-border px-3 py-1 text-xs font-medium text-muted transition-colors hover:border-red-500/30 hover:text-red-400 disabled:opacity-50"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      {outgoing.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-medium text-muted">Pending requests</h3>
          <div className="flex flex-col gap-2">
            {outgoing.map((u) => (
              <div key={u.id} className="flex items-center justify-between rounded-xl border border-border bg-surface p-3 opacity-60">
                <div className="flex items-center gap-3">
                  {u.image ? (
                    <img src={u.image} alt="" className="h-10 w-10 rounded-full" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover text-muted">
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                      </svg>
                    </div>
                  )}
                  <p className="text-sm font-medium">{u.name ?? "Unknown"}</p>
                </div>
                <span className="text-xs text-muted">Waiting...</span>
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
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-sm text-muted">No pending friend requests</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {pending.map((p) => (
        <div key={p.friendshipId} className="flex items-center justify-between rounded-xl border border-border bg-surface p-3">
          <div className="flex items-center gap-3">
            {p.user.image ? (
              <img src={p.user.image} alt="" className="h-10 w-10 rounded-full" referrerPolicy="no-referrer" />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover text-muted">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                </svg>
              </div>
            )}
            <div>
              <p className="text-sm font-medium">{p.user.name ?? "Unknown"}</p>
              <p className="text-xs text-muted">Wants to be your friend</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onRespond(p.friendshipId, "accept")}
              disabled={actionLoading.has(p.friendshipId)}
              className="rounded-lg bg-accent px-3 py-1 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              Accept
            </button>
            <button
              onClick={() => onRespond(p.friendshipId, "reject")}
              disabled={actionLoading.has(p.friendshipId)}
              className="rounded-lg border border-border px-3 py-1 text-xs font-medium text-muted transition-colors hover:bg-surface-hover hover:text-foreground disabled:opacity-50"
            >
              Decline
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
