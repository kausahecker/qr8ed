"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { User, Users, Music, Calendar, ArrowLeft, UserPlus, UserMinus, Check, Clock, Plus } from "lucide-react";
import AppShell from "@/components/app-shell";

export default function UserProfileWrapper() {
  return <Suspense><UserProfilePage /></Suspense>;
}

type ProfileUser = {
  id: string;
  name: string | null;
  image: string | null;
  createdAt: string;
};

type TrackInfo = { name: string; artist: string; album: string | null; image: string | null };

type Activity = {
  playing: boolean;
  track?: TrackInfo;
  lastPlayed?: TrackInfo;
} | null;

type Playlist = {
  id: string;
  spotifyId?: string | null;
  youtubeId?: string | null;
  source: string;
  name: string;
  image?: string | null;
  tracks: number;
  owner: string;
};

type ProfileData = {
  user: ProfileUser;
  friendshipStatus: "self" | "friends" | "pending_sent" | "pending_received" | "none";
  friendCount: number;
  activity: Activity;
  playlists: Playlist[];
};

function formatJoinDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function UserProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [savingId, setSavingId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    fetch(`/api/users/${id}`)
      .then((r) => {
        if (!r.ok) throw new Error(r.status === 404 ? "User not found" : "Failed to load profile");
        return r.json();
      })
      .then((d) => setProfile(d))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  const isMe = session?.user?.id === id;

  const handleSave = async (playlistId: string) => {
    setSavingId(playlistId);
    try {
      const res = await fetch(`/api/playlists/${playlistId}/save`, { method: "POST" });
      if (res.ok) {
        setSavedIds((prev) => new Set(prev).add(playlistId));
      }
    } catch {}
    setSavingId(null);
  };

  const sendRequest = async () => {
    if (!profile) return;
    setActionLoading(true);
    try {
      const res = await fetch("/api/friends/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: profile.user.id }),
      });
      if (res.ok) {
        setProfile({ ...profile, friendshipStatus: "pending_sent" });
      }
    } catch {}
    setActionLoading(false);
  };

  const removeFriend = async () => {
    if (!profile) return;
    setActionLoading(true);
    try {
      const res = await fetch("/api/friends/remove", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: profile.user.id }),
      });
      if (res.ok) {
        setProfile({ ...profile, friendshipStatus: "none", friendCount: Math.max(0, profile.friendCount - 1) });
      }
    } catch {}
    setActionLoading(false);
  };

  const acceptRequest = async () => {
    if (!profile) return;
    setActionLoading(true);
    try {
      const res = await fetch("/api/friends/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: profile.user.id, action: "accept" }),
      });
      if (res.ok) {
        setProfile({ ...profile, friendshipStatus: "friends", friendCount: profile.friendCount + 1 });
      }
    } catch {}
    setActionLoading(false);
  };

  return (
    <AppShell>
      <div className="p-5 sm:p-8 max-w-4xl mx-auto">
        {/* Back button */}
        <button
          onClick={() => router.back()}
          className="mb-6 flex items-center gap-1.5 text-sm text-muted hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-muted border-t-accent" />
          </div>
        ) : error || !profile ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted">
            <User className="h-14 w-14 mb-4 opacity-40" />
            <p className="text-sm font-medium">{error ?? "Something went wrong"}</p>
          </div>
        ) : (
          <>
            {/* Profile header */}
            <div className="flex flex-col items-center pb-8 border-b border-border">
              {profile.user.image ? (
                <img
                  src={profile.user.image}
                  alt=""
                  className="h-24 w-24 rounded-full ring-2 ring-border shadow-lg mb-4"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-full bg-surface ring-2 ring-border shadow-lg text-muted mb-4">
                  <User className="h-12 w-12" />
                </div>
              )}
              <h2 className="text-xl font-bold tracking-tight">
                {profile.user.name ?? "Unknown"}
              </h2>

              {/* Activity */}
              {profile.activity?.playing && profile.activity.track ? (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1DB954] opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#1DB954]" />
                  </span>
                  Listening to <span className="font-medium text-foreground">{profile.activity.track.name}</span> by {profile.activity.track.artist}
                </p>
              ) : profile.activity?.lastPlayed ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  Last played <span className="font-medium text-muted">{profile.activity.lastPlayed.name}</span> by {profile.activity.lastPlayed.artist}
                </p>
              ) : null}

              <div className="mt-2.5 flex items-center gap-4 text-xs text-muted">
                <span className="flex items-center gap-1">
                  <Users className="h-3 w-3" />
                  {profile.friendCount} friend{profile.friendCount !== 1 && "s"}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  Joined {formatJoinDate(profile.user.createdAt)}
                </span>
              </div>

              {/* Friendship action */}
              {!isMe && (
                <div className="mt-4">
                  {profile.friendshipStatus === "friends" && (
                    <button
                      onClick={removeFriend}
                      disabled={actionLoading}
                      className="group/btn flex items-center gap-1.5 rounded-lg bg-accent/10 px-3 py-1.5 text-xs font-medium text-accent transition-all hover:bg-red-500/15 hover:text-red-400 active:scale-[0.98] disabled:opacity-50"
                    >
                      <Check className="h-3 w-3 group-hover/btn:hidden" />
                      <UserMinus className="h-3 w-3 hidden group-hover/btn:block" />
                      <span className="group-hover/btn:hidden">Friends</span>
                      <span className="hidden group-hover/btn:inline">{actionLoading ? "Removing..." : "Unfriend"}</span>
                    </button>
                  )}
                  {profile.friendshipStatus === "pending_sent" && (
                    <span className="flex items-center gap-1.5 rounded-lg bg-surface ring-1 ring-border px-3 py-1.5 text-xs font-medium text-muted">
                      <Clock className="h-3 w-3" />
                      Request sent
                    </span>
                  )}
                  {profile.friendshipStatus === "pending_received" && (
                    <button
                      onClick={acceptRequest}
                      disabled={actionLoading}
                      className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white transition-all hover:bg-accent-hover active:scale-[0.98] disabled:opacity-50"
                    >
                      <Check className="h-3 w-3" />
                      {actionLoading ? "Accepting..." : "Accept friend request"}
                    </button>
                  )}
                  {profile.friendshipStatus === "none" && (
                    <button
                      onClick={sendRequest}
                      disabled={actionLoading}
                      className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white transition-all hover:bg-accent-hover active:scale-[0.98] disabled:opacity-50"
                    >
                      <UserPlus className="h-3 w-3" />
                      {actionLoading ? "Sending..." : "Add friend"}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Library section */}
            <div className="mt-8">
              <div className="mb-5 flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/10 text-accent">
                  <Music className="h-3.5 w-3.5" />
                </div>
                <h3 className="text-sm font-semibold tracking-tight">
                  {isMe ? "My Playlists" : `${profile.user.name?.split(" ")[0] ?? "Their"}'s Playlists`}
                </h3>
                <span className="text-xs text-muted">{profile.playlists.length}</span>
              </div>

              {profile.friendshipStatus === "none" || profile.friendshipStatus === "pending_sent" || profile.friendshipStatus === "pending_received" ? (
                <div className="flex flex-col items-center py-16 text-center">
                  <Music className="h-10 w-10 text-muted opacity-40 mb-3" />
                  <p className="text-sm text-muted-foreground">
                    Add {profile.user.name?.split(" ")[0] ?? "them"} as a friend to see their library
                  </p>
                </div>
              ) : profile.playlists.length === 0 ? (
                <div className="flex flex-col items-center py-16 text-center">
                  <Music className="h-10 w-10 text-muted opacity-40 mb-3" />
                  <p className="text-sm text-muted-foreground">No playlists yet</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {profile.playlists.map((p) => (
                    <div key={p.id} className="group relative">
                      <Link
                        href={
                          p.youtubeId ? `/playlist/${p.id}?source=youtube` :
                          p.spotifyId && !p.spotifyId.startsWith("local_") ? `/playlist/${p.spotifyId}` :
                          `/playlist/${p.id}?source=${p.source || "custom"}`
                        }
                      >
                        <div className="relative aspect-square overflow-hidden rounded-xl bg-surface ring-1 ring-border transition-all duration-200 group-hover:ring-accent/30 group-hover:shadow-lg group-hover:shadow-accent/5">
                          {p.image ? (
                            <>
                              <img src={p.image} alt="" className="absolute inset-0 h-full w-full object-cover scale-110 blur-2xl saturate-150 opacity-80" />
                              <img src={p.image} alt="" className="relative h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                            </>
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-surface text-muted">
                              <Music className="h-10 w-10 opacity-40" />
                            </div>
                          )}
                          {(p.source === "spotify" || p.spotifyId) && (
                            <div className="absolute bottom-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#1DB954] shadow-md">
                              <svg className="h-3 w-3" viewBox="0 0 24 24" fill="white">
                                <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/>
                              </svg>
                            </div>
                          )}
                          {(p.source === "youtube" || p.youtubeId) && (
                            <div className="absolute bottom-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#FF0000] shadow-md">
                              <svg className="h-3 w-3" viewBox="0 0 24 24" fill="white">
                                <path d="M10 15l5.19-3L10 9v6m11.56-7.83c.13.47.22 1.1.28 1.9.07.8.1 1.49.1 2.09L22 12c0 2.19-.16 3.8-.44 4.83-.25.9-.83 1.48-1.73 1.73-.47.13-1.33.22-2.65.28-1.3.07-2.49.1-3.59.1L12 19c-4.19 0-6.8-.16-7.83-.44-.9-.25-1.48-.83-1.73-1.73-.13-.47-.22-1.1-.28-1.9-.07-.8-.1-1.49-.1-2.09L2 12c0-2.19.16-3.8.44-4.83.25-.9.83-1.48 1.73-1.73.47-.13 1.33-.22 2.65-.28 1.3-.07 2.49-.1 3.59-.1L12 5c4.19 0 6.8.16 7.83.44.9.25 1.48.83 1.73 1.73z"/>
                              </svg>
                            </div>
                          )}
                        </div>
                        <p className="mt-2.5 truncate text-sm font-medium transition-colors group-hover:text-accent">{p.name}</p>
                        <p className="truncate text-xs text-muted">{p.tracks} track{p.tracks !== 1 && "s"}</p>
                      </Link>
                      {!isMe && (
                        <button
                          onClick={() => handleSave(p.id)}
                          disabled={savingId === p.id || savedIds.has(p.id)}
                          className="absolute top-2 right-2 rounded-full bg-black/70 backdrop-blur-sm p-1.5 text-white opacity-0 transition-all group-hover:opacity-100 hover:bg-accent disabled:hover:bg-black/70"
                          title={savedIds.has(p.id) ? "Saved to library" : "Save to library"}
                        >
                          {savedIds.has(p.id) ? (
                            <Check className="h-3.5 w-3.5 text-green-400" />
                          ) : savingId === p.id ? (
                            <div className="h-3.5 w-3.5 animate-spin rounded-full border border-white/40 border-t-white" />
                          ) : (
                            <Plus className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
