"use client";

import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useCallback } from "react";
import { Menu, ChevronLeft, Music, Clock, Plus, X, Check, Camera, Disc, LogOut, Trash2, BookmarkPlus, Bookmark, Search, Globe, Lock, Play, Pause, Users, UserPlus, UserMinus, ListMusic } from "lucide-react";
import { toast } from "sonner";
import Sidebar from "@/components/sidebar";
import BottomNav from "@/components/bottom-nav";
import { useImageColors } from "@/lib/use-image-color";
import { useYouTubePlayer, type QueueItem } from "@/lib/youtube-player-context";
import { pauseExternalPlayer } from "@/lib/pause-external";
import RatingButton from "@/components/rating-button";

type Collaborator = {
  userId: string;
  name: string | null;
  image: string | null;
  role: string;
};

type PlaylistInfo = {
  id: string;
  name: string;
  description?: string;
  image?: string;
  owner: string;
  url?: string;
  followers: number;
  source?: string;
  youtubeId?: string;
  isPublic?: boolean;
  isOwner?: boolean;
  isCollaborator?: boolean;
  collaboratorRole?: string | null;
  collaborators?: Collaborator[];
};

type Track = {
  id: string;
  name: string;
  artists: string;
  release: string;
  image?: string;
  duration_ms: number;
  url?: string;
  added_at?: string;
  spotifyId?: string;
};

function decodeHtml(html: string): string {
  const map: Record<string, string> = {
    "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"',
    "&#39;": "'", "&#x27;": "'", "&apos;": "'", "&#x2F;": "/",
  };
  return html.replace(/&#x[\da-fA-F]+;|&#\d+;|&\w+;/g, (m) => {
    if (map[m]) return map[m];
    if (m.startsWith("&#x")) return String.fromCharCode(parseInt(m.slice(3, -1), 16));
    if (m.startsWith("&#")) return String.fromCharCode(parseInt(m.slice(2, -1), 10));
    return m;
  });
}

function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 200);
  return slug || "unknown";
}

function primaryArtist(name: string): string {
  return name.split(/\s*(?:&(?!\s*the\b)|,|\bfeat\.?\b|\bft\.?\b|\bfeaturing\b)\s*/i)[0].trim();
}

function titleCase(s: string) {
  return s === s.toLowerCase() ? s.replace(/\b\w/g, c => c.toUpperCase()) : s;
}

function formatDuration(ms: number) {
  const mins = Math.floor(ms / 60000);
  const secs = Math.floor((ms % 60000) / 1000);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}


export default function PlaylistContent() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const source = searchParams.get("source") || "spotify";

  const router = useRouter();
  const { data: session, status } = useSession();
  const [playlist, setPlaylist] = useState<PlaylistInfo | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [inLibrary, setInLibrary] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [trackTotal, setTrackTotal] = useState(0);
  const [tracksAvailable, setTracksAvailable] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const trackOffset = useRef(0);

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [showAddTrack, setShowAddTrack] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [searching, setSearching] = useState(false);
  const [addingTrack, setAddingTrack] = useState<string | null>(null);
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);

  const [filterQuery, setFilterQuery] = useState("");

  useEffect(() => {
    if (!showAddTrack) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") { setShowAddTrack(false); setSearchQuery(""); setSearchResults([]); } };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [showAddTrack]);

  const [showCollabPanel, setShowCollabPanel] = useState(false);
  const [friends, setFriends] = useState<{ id: string; name: string | null; image: string | null }[]>([]);
  const [friendsLoaded, setFriendsLoaded] = useState(false);
  const [addingCollab, setAddingCollab] = useState<string | null>(null);
  const [removingCollab, setRemovingCollab] = useState<string | null>(null);

  const yt = useYouTubePlayer();
  const [ytVideoIds, setYtVideoIds] = useState<Map<string, string>>(new Map());

  const [resolvedSource, setResolvedSource] = useState(source);
  const isYouTube = resolvedSource === "youtube";
  const isDbPlaylist = resolvedSource !== "spotify";
  const isCustomResolved = isDbPlaylist && !isYouTube;
  const artColors = useImageColors(playlist?.image);

  const filteredTracks = filterQuery.trim()
    ? tracks.filter((t) => {
        const q = filterQuery.toLowerCase();
        return t.name.toLowerCase().includes(q) || t.artists.toLowerCase().includes(q) || (t.release && t.release.toLowerCase().includes(q));
      })
    : tracks;

  const fetchedYtKeys = useRef(new Set<string>());
  const quotaWarned = useRef(false);

  const resolveYtId = useCallback(async (t: Track): Promise<string | null> => {
    const key = `${t.name}|${primaryArtist(t.artists)}`;
    const cached = ytVideoIds.get(key);
    if (cached) return cached;
    if (fetchedYtKeys.current.has(key)) return null;
    fetchedYtKeys.current.add(key);
    const nameArtist = `track=${encodeURIComponent(t.name)}&artist=${encodeURIComponent(primaryArtist(t.artists))}`;
    const params = t.spotifyId ? `trackId=${t.spotifyId}&${nameArtist}` : nameArtist;
    try {
      const r = await fetch(`/api/music/youtube?${params}`);
      if (r.status === 503) {
        if (!quotaWarned.current) { quotaWarned.current = true; toast.error("YouTube API quota exhausted — only cached songs are playable right now"); }
        return null;
      }
      if (!r.ok) return null;
      const d = await r.json();
      if (d?.videoId) {
        setYtVideoIds((prev) => new Map(prev).set(key, d.videoId));
        return d.videoId;
      }
    } catch {}
    return null;
  }, [ytVideoIds]);

  // Only batch-fetch cached IDs (trackId lookup hits DB cache, no YouTube API cost)
  useEffect(() => {
    if (tracks.length === 0) return;
    tracks.forEach((t) => {
      if (!t.spotifyId) return;
      const key = `${t.name}|${primaryArtist(t.artists)}`;
      if (fetchedYtKeys.current.has(key)) return;
      fetchedYtKeys.current.add(key);
      fetch(`/api/music/youtube?trackId=${t.spotifyId}&track=${encodeURIComponent(t.name)}&artist=${encodeURIComponent(primaryArtist(t.artists))}`)
        .then((r) => r.ok ? r.json() : null)
        .then((d) => {
          if (d?.videoId) setYtVideoIds((prev) => new Map(prev).set(key, d.videoId));
        })
        .catch(() => {});
    });
  }, [tracks]);

  const [resolvingTrack, setResolvingTrack] = useState<string | null>(null);

  const playTrackYt = async (track: Track, trackIndex: number) => {
    const key = `${track.name}|${primaryArtist(track.artists)}`;
    let videoId = ytVideoIds.get(key);
    if (!videoId) {
      setResolvingTrack(track.id);
      videoId = await resolveYtId(track) ?? undefined;
      setResolvingTrack(null);
      if (!videoId) { toast("Song currently unavailable"); return; }
    }
    // Build queue from already-resolved tracks
    const items = tracks
      .map((t) => {
        const k = `${t.name}|${primaryArtist(t.artists)}`;
        const vid = k === key ? videoId : ytVideoIds.get(k);
        if (!vid) return null;
        return {
          videoId: vid,
          track: {
            name: t.name,
            artistName: primaryArtist(t.artists),
            releaseName: (t.release ?? null) as string | null,
            image: (t.image ?? null) as string | null,
            slug: slugify(`${primaryArtist(t.artists)}-${t.name}`),
          },
        };
      })
      .filter((x): x is QueueItem => x !== null);
    if (items.length === 0) return;
    pauseExternalPlayer();
    const queueIdx = items.findIndex((it) => it.videoId === videoId);
    yt.playQueue(items, queueIdx >= 0 ? queueIdx : 0);
  };

  const playAllYt = async () => {
    // Resolve the first track if needed
    if (tracks.length > 0) {
      const firstKey = `${tracks[0].name}|${primaryArtist(tracks[0].artists)}`;
      if (!ytVideoIds.get(firstKey)) {
        setResolvingTrack(tracks[0].id);
        await resolveYtId(tracks[0]);
        setResolvingTrack(null);
      }
    }
    const items = tracks
      .map((t) => {
        const k = `${t.name}|${primaryArtist(t.artists)}`;
        const vid = ytVideoIds.get(k);
        if (!vid) return null;
        return {
          videoId: vid,
          track: {
            name: t.name,
            artistName: primaryArtist(t.artists),
            releaseName: (t.release ?? null) as string | null,
            image: (t.image ?? null) as string | null,
            slug: slugify(`${primaryArtist(t.artists)}-${t.name}`),
          },
        };
      })
      .filter((x): x is QueueItem => x !== null);
    if (items.length === 0) { toast("Songs currently unavailable"); return; }
    pauseExternalPlayer();
    yt.playQueue(items, 0);
  };

  const [editingName, setEditingName] = useState(false);
  const [editingDesc, setEditingDesc] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftDesc, setDraftDesc] = useState("");
  const imageInputRef = useRef<HTMLInputElement>(null);

  const toggleVisibility = async () => {
    if (!playlist) return;
    const newValue = !playlist.isPublic;
    setPlaylist((p) => p ? { ...p, isPublic: newValue } : p);
    await fetch(`/api/playlists/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublic: newValue }),
    });
  };

  const saveField = async (field: string, value: string) => {
    await fetch(`/api/playlists/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: value }),
    });
  };

  const loadFriends = useCallback(async () => {
    if (friendsLoaded) return;
    try {
      const res = await fetch("/api/friends");
      const data = await res.json();
      const accepted = (data.friends ?? []).filter((f: { status: string }) => f.status === "accepted");
      setFriends(accepted.map((f: { id: string; name: string | null; image: string | null }) => ({ id: f.id, name: f.name, image: f.image })));
      setFriendsLoaded(true);
    } catch {}
  }, [friendsLoaded]);

  const addCollaborator = async (userId: string) => {
    setAddingCollab(userId);
    try {
      const res = await fetch(`/api/playlists/${id}/collaborators`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, role: "editor" }),
      });
      if (res.ok) {
        const data = await res.json();
        setPlaylist((p) => p ? { ...p, collaborators: [...(p.collaborators ?? []), data.collaborator] } : p);
        toast("Collaborator added");
      } else {
        const err = await res.json();
        toast(err.error || "Failed to add");
      }
    } catch { toast("Failed to add collaborator"); }
    finally { setAddingCollab(null); }
  };

  const removeCollaborator = async (userId: string) => {
    setRemovingCollab(userId);
    try {
      const res = await fetch(`/api/playlists/${id}/collaborators`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (res.ok) {
        setPlaylist((p) => p ? { ...p, collaborators: (p.collaborators ?? []).filter((c) => c.userId !== userId) } : p);
        toast("Collaborator removed");
      }
    } catch { toast("Failed to remove"); }
    finally { setRemovingCollab(null); }
  };

  useEffect(() => {
    if (status !== "authenticated") return;
    fetch("/api/library", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const mine = (d.playlists ?? []) as Array<{ id: string; spotifyId?: string }>;
        const collab = (d.collabPlaylists ?? []) as Array<{ id: string }>;
        const found = isDbPlaylist
          ? mine.some((p) => p.id === id) || collab.some((p) => p.id === id)
          : mine.some((p) => p.spotifyId === id);
        setInLibrary(found);
      })
      .catch(() => {});
  }, [id, status, isDbPlaylist]);

  const handleSaveToLibrary = async () => {
    if (!playlist) return;
    setSaving(true);
    setInLibrary(true);
    try {
      const res = await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playlists: [{ spotifyId: id, name: playlist.name, image: playlist.image, tracks: trackTotal, owner: playlist.owner }] }),
      });
      if (!res.ok) setInLibrary(false);
    } catch {
      setInLibrary(false);
    }
    setSaving(false);
  };

  const handleDelete = async () => {
    if (!confirm("Delete this playlist from your library?")) return;
    setDeleting(true);
    setInLibrary(false);
    try {
      const body = isDbPlaylist ? { id } : { spotifyId: id };
      const res = await fetch("/api/library", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setInLibrary(true);
        setDeleting(false);
        setError(data.error || "Failed to delete");
        return;
      }
      setDeleting(false);
      if (isDbPlaylist) router.push("/explore");
    } catch {
      setInLibrary(true);
      setDeleting(false);
      setError("Failed to delete playlist");
    }
  };

  const handleNameSave = () => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== playlist?.name) {
      setPlaylist((p) => p ? { ...p, name: trimmed } : p);
      saveField("name", trimmed);
    }
    setEditingName(false);
  };

  const handleDescSave = () => {
    const trimmed = draftDesc.trim();
    if (trimmed !== (playlist?.description ?? "")) {
      setPlaylist((p) => p ? { ...p, description: trimmed || undefined } : p);
      saveField("description", trimmed);
    }
    setEditingDesc(false);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setPlaylist((p) => p ? { ...p, image: dataUrl } : p);
      saveField("image", dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const loadCustomPlaylist = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/playlists/${id}`);
      if (!res.ok) {
        if (res.status === 404) {
          setResolvedSource("spotify");
          return;
        }
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `Error ${res.status}`);
      }
      const d = await res.json();
      setPlaylist({ ...d.playlist, source: d.playlist.source, followers: 0 });
      setTracks(d.tracks ?? []);
      setTrackTotal(d.total ?? 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load playlist");
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadMore = useRef<() => void>(() => {});
  loadMore.current = () => {
    if (loading || isDbPlaylist) return;
    if (trackTotal > 0 && trackOffset.current >= trackTotal) return;
    setLoading(true);
    const off = trackOffset.current;
    fetch(`/api/spotify/playlists/${id}?offset=${off}&limit=100`)
      .then(async (r) => {
        if (!r.ok) {
          const body = await r.json().catch(() => ({}));
          const detail = body.detail || body.error || "";
          throw new Error(detail ? `API error ${r.status}: ${detail}` : `API error ${r.status}`);
        }
        return r.json();
      })
      .then((d) => {
        if (d.playlist) setPlaylist(d.playlist);
        if (d.tracksAvailable === false) {
          setTracksAvailable(false);
          setTrackTotal(d.total);
          return;
        }
        const incoming = d.tracks as Track[];
        trackOffset.current = off + incoming.length;
        setTracks((prev) => [...prev, ...incoming]);
        setTrackTotal(d.total);
      })
      .catch((e) => setError(e.message ?? "Failed to load playlist"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (isDbPlaylist) {
      loadCustomPlaylist();
    } else {
      loadMore.current();
    }
  }, [id, isDbPlaylist, loadCustomPlaylist]);

  useEffect(() => {
    if (isDbPlaylist) return;
    const el = sentinel.current;
    if (!el) return;
    const scrollRoot = el.closest("main");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore.current();
      },
      { root: scrollRoot, rootMargin: "400px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [tracks.length, trackTotal, isDbPlaylist]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }
    searchTimeout.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/spotify/search?q=${encodeURIComponent(query)}`);
        const data = await res.json();
        setSearchResults(
          (data.tracks ?? []).map((t: { id: string; name: string; artist: string; release: string; image?: string; duration_ms: number; url?: string }) => ({
            id: t.id,
            name: t.name,
            artists: t.artist,
            release: t.release,
            image: t.image,
            duration_ms: t.duration_ms,
            url: t.url,
            spotifyId: t.id,
          }))
        );
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
  };

  const handleAddTrack = async (track: Track) => {
    setAddingTrack(track.id);
    try {
      await fetch(`/api/playlists/${id}/tracks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tracks: [{
            trackName: track.name,
            artist: track.artists,
            release: track.release,
            image: track.image,
            duration: track.duration_ms,
            spotifyId: track.spotifyId,
            url: track.url,
          }],
        }),
      });
      setTracks((prev) => [...prev, track]);
      setTrackTotal((prev) => prev + 1);
    } finally {
      setAddingTrack(null);
    }
  };

  const handleRemoveTrack = async (trackId: string) => {
    setTracks((prev) => prev.filter((t) => t.id !== trackId));
    setTrackTotal((prev) => prev - 1);
    await fetch(`/api/playlists/${id}/tracks`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trackId }),
    });
  };

  useEffect(() => {
    if (status !== "loading" && !session) {
      router.replace("/login");
    }
  }, [status, session, router]);

  if (status === "loading" || !session) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Disc className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <Disc className="h-12 w-12 text-muted" />
        <p className="text-sm text-muted-foreground">{error}</p>
        <div className="flex gap-3">
          <Link href="/explore" className="rounded-full px-5 py-2 text-sm text-muted-foreground ring-1 ring-border transition-colors hover:bg-surface-hover hover:text-foreground active:bg-surface-hover active:text-foreground press">Go back</Link>
          <button onClick={() => { setError(null); isDbPlaylist ? loadCustomPlaylist() : loadMore.current(); }} className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 active:opacity-90 press">Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 sm:px-6 shrink-0 shadow-[0_1px_0_0_rgba(255,255,255,0.04)]">
        <div className="flex items-center gap-3">
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-white/[0.04] hover:text-foreground active:bg-white/[0.04] active:text-foreground sm:hidden">
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/explore" className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-white/[0.04] hover:text-foreground active:bg-white/[0.04] active:text-foreground">
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-lg font-bold tracking-tight sm:text-xl truncate">{playlist?.name ? decodeHtml(playlist.name) : "Playlist"}</h1>
        </div>
        <div className="flex items-center gap-3">
          {session.user?.image && <img src={session.user.image} alt="" className="h-8 w-8 rounded-full ring-1 ring-border" referrerPolicy="no-referrer" />}
          <span className="hidden text-sm text-muted-foreground sm:block">{session.user?.name}</span>
          <button onClick={() => signOut()} className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-white/[0.04] hover:text-foreground active:bg-white/[0.04] active:text-foreground">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

        <main className="flex-1 overflow-y-auto pb-36 sm:pb-0">
          {/* Playlist hero — cassette tape style */}
          {playlist && (
            <div className="relative p-6 sm:p-8 pb-4">
              {/* Art-derived gradient background */}
              {artColors && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: [
                      `radial-gradient(ellipse 80% 80% at 20% 0%, rgba(${artColors.primary}, 0.2) 0%, transparent 70%)`,
                      `radial-gradient(ellipse 70% 70% at 80% 0%, rgba(${artColors.secondary}, 0.15) 0%, transparent 70%)`,
                    ].join(", "),
                  }}
                />
              )}

              <div className="relative group mx-auto max-w-xl">
                {/* Cassette body */}
                <div
                  className="relative overflow-hidden rounded-xl transition-all duration-300"
                  style={{
                    aspectRatio: "1.6 / 1",
                    background: "linear-gradient(180deg, #1c1c20 0%, #141418 50%, #1a1710 100%)",
                    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06), inset 0 -2px 0 rgba(0,0,0,0.4), 0 8px 32px rgba(0,0,0,0.6), 0 2px 8px rgba(0,0,0,0.4)",
                    border: "1px solid rgba(255,255,255,0.05)",
                  }}
                >
                  {/* Cross-hatch texture overlay */}
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backgroundImage: `
                        repeating-linear-gradient(45deg, transparent 0px, transparent 3px, rgba(255,255,255,0.015) 3px, rgba(255,255,255,0.015) 4px),
                        repeating-linear-gradient(-45deg, transparent 0px, transparent 3px, rgba(255,255,255,0.015) 3px, rgba(255,255,255,0.015) 4px)
                      `,
                      backgroundSize: "8px 8px",
                    }}
                  />

                  {/* Phillips-head screws — all 4 corners */}
                  {[
                    { top: "4%", left: "4%" },
                    { top: "4%", right: "4%" },
                    { bottom: "4%", left: "4%" },
                    { bottom: "4%", right: "4%" },
                  ].map((pos, i) => (
                    <div key={i} className="absolute h-[3.5%] w-[2.2%] rounded-full z-10" style={{ ...pos, background: "radial-gradient(circle, #0d0d0d 30%, #2a2a2e 60%, #1a1a1e 100%)", boxShadow: "inset 0 1px 2px rgba(0,0,0,0.9), 0 0.5px 0 rgba(255,255,255,0.08), 0 0 3px rgba(0,0,0,0.5)" }}>
                      <div className="absolute top-1/2 left-[20%] right-[20%] h-px bg-[#333] -translate-y-1/2" />
                      <div className="absolute left-1/2 top-[20%] bottom-[20%] w-px bg-[#333] -translate-x-1/2" />
                    </div>
                  ))}

                  {/* === COLORED LABEL STRIP === */}
                  <div
                    className="absolute z-10 overflow-hidden"
                    style={{
                      top: "6%", left: "8%", right: "8%", height: "30%",
                      borderRadius: "4px",
                      background: artColors
                        ? `linear-gradient(135deg, rgba(${artColors.primary}, 0.7) 0%, rgba(${artColors.secondary}, 0.5) 50%, rgba(${artColors.primary}, 0.6) 100%)`
                        : "linear-gradient(135deg, #6b4c9a 0%, #8b5fbf 50%, #6b4c9a 100%)",
                      boxShadow: "inset 0 1px 0 rgba(255,255,255,0.15), inset 0 -1px 0 rgba(0,0,0,0.2), 0 2px 6px rgba(0,0,0,0.3)",
                      border: "1px solid rgba(255,255,255,0.1)",
                    }}
                  >
                    {/* Label texture — subtle horizontal lines */}
                    <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: "repeating-linear-gradient(0deg, transparent 0px, transparent 2px, rgba(255,255,255,0.03) 2px, rgba(255,255,255,0.03) 3px)", backgroundSize: "100% 4px" }} />

                    {/* Label content: release art + playlist info */}
                    <div className="absolute inset-0 flex items-center px-[4%] gap-[3%]">
                      {/* Release art thumbnail on label */}
                      <div
                        className="shrink-0 overflow-hidden group/img relative"
                        style={{ width: "22%", height: "78%", borderRadius: "3px", border: "1px solid rgba(255,255,255,0.15)", boxShadow: "0 2px 6px rgba(0,0,0,0.4)" }}
                      >
                        {playlist.image ? (
                          <img src={playlist.image} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="h-full w-full bg-black/30 flex items-center justify-center">
                            <Music className="h-6 w-6 text-white/40" />
                          </div>
                        )}
                        <button
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); playAllYt(); }}
                            className="absolute inset-0 z-20 flex items-center justify-center rounded bg-black/40 opacity-0 group-hover/img:opacity-100 group-active/img:opacity-100 transition-opacity cursor-pointer"
                          >
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500 shadow-lg">
                              <Play className="h-4 w-4 ml-0.5 text-white" fill="white" />
                            </div>
                          </button>
                        {isCustomResolved ? (
                          <button
                            onClick={(e) => { e.preventDefault(); imageInputRef.current?.click(); }}
                            className="absolute inset-0 z-20 flex items-center justify-center rounded bg-black/60 opacity-0 group-hover/img:opacity-100 transition-opacity cursor-pointer backdrop-blur-sm"
                          >
                            <div className="flex flex-col items-center gap-1 text-white">
                              <Camera className="h-4 w-4" />
                              <span className="text-[8px] font-medium">Change</span>
                            </div>
                          </button>
                        ) : null}
                      </div>

                      {/* Text info */}
                      <div className="flex-1 min-w-0 py-[2%]">
                        <p className="text-white font-bold text-sm sm:text-base truncate leading-tight drop-shadow-sm">{playlist.name}</p>
                        <p className="text-white/70 text-[10px] sm:text-xs mt-0.5 truncate drop-shadow-sm">{playlist.owner}</p>
                        {/* Source badge inline */}
                        <div className="flex items-center gap-1.5 mt-1">
                          {(playlist.source === "spotify" || !isDbPlaylist) && (
                            <div className="flex h-4 w-4 items-center justify-center rounded-full bg-[#1DB954] shadow-sm">
                              <svg className="h-2.5 w-2.5" viewBox="0 0 24 24" fill="white">
                                <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/>
                              </svg>
                            </div>
                          )}
                          {isYouTube && (
                            <div className="flex h-4 w-4 items-center justify-center rounded-full bg-[#FF0000] shadow-sm">
                              <svg className="h-2.5 w-2.5" viewBox="0 0 24 24" fill="white">
                                <path d="M10 15l5.19-3L10 9v6m11.56-7.83c.13.47.22 1.1.28 1.9.07.8.1 1.49.1 2.09L22 12c0 2.19-.16 3.8-.44 4.83-.25.9-.83 1.48-1.73 1.73-.47.13-1.33.22-2.65.28-1.3.07-2.49.1-3.59.1L12 19c-4.19 0-6.8-.16-7.83-.44-.9-.25-1.48-.83-1.73-1.73-.13-.47-.22-1.1-.28-1.9-.07-.8-.1-1.49-.1-2.09L2 12c0-2.19.16-3.8.44-4.83.25-.9.83-1.48 1.73-1.73.47-.13 1.33-.22 2.65-.28 1.3-.07 2.49-.1 3.59-.1L12 5c4.19 0 6.8.16 7.83.44.9.25 1.48.83 1.73 1.73z"/>
                              </svg>
                            </div>
                          )}
                          <span className="text-white/50 text-[9px] sm:text-[10px] font-medium">{trackTotal} {trackTotal === 1 ? "track" : "tracks"}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* === TAPE WINDOW — clear plastic viewing area === */}
                  <div
                    className="absolute overflow-hidden"
                    style={{
                      top: "40%", left: "12%", right: "12%", height: "34%",
                      borderRadius: "6px",
                      background: "linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.04) 50%, rgba(255,255,255,0.06) 100%)",
                      boxShadow: "inset 0 2px 6px rgba(0,0,0,0.6), inset 0 -1px 0 rgba(255,255,255,0.08), 0 1px 0 rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.1)",
                    }}
                  >
                    {/* Left reel — with tape wound */}
                    <div
                      className="absolute rounded-full transition-transform duration-[2s] group-hover:rotate-180 group-active:rotate-180"
                      style={{
                        top: "8%", left: "5%",
                        width: "40%", height: "84%",
                      }}
                    >
                      {/* Tape wound around reel */}
                      <div className="absolute inset-[6%] rounded-full" style={{ background: "radial-gradient(circle, transparent 32%, #2a1a0a 33%, #3d2810 55%, #2a1a0a 56%, transparent 57%)", opacity: 0.7 }} />
                      {/* Reel hub */}
                      <div className="absolute inset-[22%] rounded-full" style={{ background: "radial-gradient(circle, #0a0a0a 20%, #1a1a1e 22%, #252528 40%, #1a1a1e 60%, #252528 80%, #1a1a1e 100%)", boxShadow: "0 0 6px rgba(0,0,0,0.5), inset 0 0 4px rgba(255,255,255,0.05)" }}>
                        {/* Spokes */}
                        <div className="absolute inset-[12%] rounded-full" style={{ background: "conic-gradient(from 0deg, transparent 0deg, #3a3a3e 3deg, transparent 6deg, transparent 57deg, #3a3a3e 60deg, transparent 63deg, transparent 117deg, #3a3a3e 120deg, transparent 123deg, transparent 177deg, #3a3a3e 180deg, transparent 183deg, transparent 237deg, #3a3a3e 240deg, transparent 243deg, transparent 297deg, #3a3a3e 300deg, transparent 303deg, transparent 360deg)" }} />
                        {/* Center hole */}
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[18%] w-[18%] rounded-full bg-[#0a0a0a] ring-1 ring-white/[0.08]" />
                      </div>
                    </div>

                    {/* Right reel — with tape wound */}
                    <div
                      className="absolute rounded-full transition-transform duration-[2s] group-hover:-rotate-180 group-active:-rotate-180"
                      style={{
                        top: "8%", right: "5%",
                        width: "40%", height: "84%",
                      }}
                    >
                      {/* Tape wound (less tape — this is the take-up reel) */}
                      <div className="absolute inset-[14%] rounded-full" style={{ background: "radial-gradient(circle, transparent 38%, #2a1a0a 39%, #3d2810 50%, #2a1a0a 51%, transparent 52%)", opacity: 0.7 }} />
                      {/* Reel hub */}
                      <div className="absolute inset-[22%] rounded-full" style={{ background: "radial-gradient(circle, #0a0a0a 20%, #1a1a1e 22%, #252528 40%, #1a1a1e 60%, #252528 80%, #1a1a1e 100%)", boxShadow: "0 0 6px rgba(0,0,0,0.5), inset 0 0 4px rgba(255,255,255,0.05)" }}>
                        {/* Spokes */}
                        <div className="absolute inset-[12%] rounded-full" style={{ background: "conic-gradient(from 30deg, transparent 0deg, #3a3a3e 3deg, transparent 6deg, transparent 57deg, #3a3a3e 60deg, transparent 63deg, transparent 117deg, #3a3a3e 120deg, transparent 123deg, transparent 177deg, #3a3a3e 180deg, transparent 183deg, transparent 237deg, #3a3a3e 240deg, transparent 243deg, transparent 297deg, #3a3a3e 300deg, transparent 303deg, transparent 360deg)" }} />
                        {/* Center hole */}
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[18%] w-[18%] rounded-full bg-[#0a0a0a] ring-1 ring-white/[0.08]" />
                      </div>
                    </div>

                    {/* Tape path — the magnetic tape between reels */}
                    <div className="absolute" style={{ top: "46%", left: "26%", right: "26%", height: "2px", background: "linear-gradient(90deg, transparent 0%, #3d2810 10%, #4a3015 50%, #3d2810 90%, transparent 100%)" }} />
                    {/* Tape curves from reels down to head */}
                    <div className="absolute" style={{ top: "48%", left: "2%", width: "24%", height: "48%", borderBottom: "2px solid #3d2810", borderLeft: "2px solid #3d2810", borderRadius: "0 0 0 50%", borderRight: "none", borderTop: "none" }} />
                    <div className="absolute" style={{ top: "48%", right: "2%", width: "24%", height: "48%", borderBottom: "2px solid #3d2810", borderRight: "2px solid #3d2810", borderRadius: "0 0 50% 0", borderLeft: "none", borderTop: "none" }} />
                    {/* Head guide — metallic playback head */}
                    <div className="absolute" style={{ bottom: "0%", left: "30%", right: "30%", height: "14%", background: "linear-gradient(180deg, #3a3a3e 0%, #2a2a2e 50%, #222226 100%)", borderRadius: "4px 4px 0 0", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12), 0 -1px 3px rgba(0,0,0,0.3)" }}>
                      <div className="absolute top-[25%] left-[15%] right-[15%] h-[20%] rounded-sm bg-[#555] shadow-inner" />
                    </div>
                  </div>

                  {/* === WARM BOTTOM SECTION === */}
                  <div
                    className="pointer-events-none absolute bottom-0 left-0 right-0 h-[22%]"
                    style={{
                      background: "linear-gradient(180deg, transparent 0%, rgba(180,160,100,0.06) 40%, rgba(180,160,100,0.1) 100%)",
                    }}
                  />

                  {/* Bottom grip lines */}
                  <div className="absolute bottom-[2.5%] left-1/2 -translate-x-1/2 flex gap-[5px]">
                    {[...Array(7)].map((_, i) => (
                      <div key={i} className="h-[3px] w-[10px] rounded-[1px]" style={{ background: "rgba(180,160,100,0.08)", boxShadow: "inset 0 0.5px 0 rgba(255,255,255,0.03)" }} />
                    ))}
                  </div>

                  {/* Shell seam line */}
                  <div className="pointer-events-none absolute top-[38%] left-[4%] right-[4%] h-px bg-white/[0.04]" />

                  {/* Shell highlight */}
                  <div className="pointer-events-none absolute inset-0 rounded-xl" style={{ background: "linear-gradient(170deg, rgba(255,255,255,0.05) 0%, transparent 25%, transparent 100%)" }} />

                  {/* Hover glow */}
                  <div
                    className="pointer-events-none absolute inset-0 rounded-xl opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-active:opacity-100"
                    style={{ boxShadow: artColors ? `inset 0 0 20px rgba(${artColors.primary}, 0.05), 0 0 20px rgba(${artColors.primary}, 0.08)` : "inset 0 0 20px rgba(255,255,255,0.03), 0 0 20px rgba(96,165,250,0.06)" }}
                  />
                </div>
              </div>

              {isCustomResolved && (
                <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
              )}

              {/* Info + actions below cassette */}
              <div className="mt-5 text-center">
                {isCustomResolved && editingName ? (
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onBlur={handleNameSave}
                    onKeyDown={(e) => { if (e.key === "Enter") handleNameSave(); if (e.key === "Escape") setEditingName(false); }}
                    autoFocus
                    className="text-2xl font-bold tracking-tight sm:text-3xl bg-transparent border-b-2 border-accent outline-none w-full max-w-md mx-auto text-foreground text-center"
                  />
                ) : (
                  <h2
                    className={`text-2xl font-bold tracking-tight sm:text-3xl ${isCustomResolved ? "cursor-pointer hover:opacity-70 active:opacity-70 transition-opacity" : ""}`}
                    onClick={() => { if (isCustomResolved) { setDraftName(playlist.name); setEditingName(true); } }}
                  >
                    {decodeHtml(playlist.name)}
                  </h2>
                )}

                {isCustomResolved && editingDesc ? (
                  <textarea
                    value={draftDesc}
                    onChange={(e) => setDraftDesc(e.target.value)}
                    onBlur={handleDescSave}
                    onKeyDown={(e) => { if (e.key === "Escape") setEditingDesc(false); }}
                    autoFocus
                    rows={2}
                    className="mt-2 w-full max-w-md mx-auto text-sm bg-transparent border-b border-accent/50 outline-none text-muted-foreground resize-none text-center"
                    placeholder="Add liner notes..."
                  />
                ) : (
                  playlist.description ? (
                    <p
                      className={`mt-1.5 text-sm text-muted-foreground italic ${isCustomResolved ? "cursor-pointer hover:opacity-70 active:opacity-70 transition-opacity" : ""}`}
                      onClick={() => { if (isCustomResolved) { setDraftDesc(playlist.description ?? ""); setEditingDesc(true); } }}
                    >
                      {decodeHtml(playlist.description)}
                    </p>
                  ) : isCustomResolved ? (
                    <p
                      className="mt-1.5 text-sm text-muted cursor-pointer hover:opacity-70 active:opacity-70 transition-opacity italic"
                      onClick={() => { setDraftDesc(""); setEditingDesc(true); }}
                    >
                      Add liner notes...
                    </p>
                  ) : null
                )}

                <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted">
                  {playlist.owner && <span className="font-medium text-muted-foreground">{playlist.owner}</span>}
                  {playlist.isPublic !== undefined && (
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      {playlist.isPublic ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                      {playlist.isPublic ? "Public" : "Private"}
                    </span>
                  )}
                  {(playlist.collaborators?.length ?? 0) > 0 && (
                    <span className="inline-flex items-center gap-1 text-accent">
                      <Users className="h-3 w-3" />
                      Collaborative
                    </span>
                  )}
                  {trackTotal > 0 && <span>{trackTotal} track{trackTotal !== 1 && "s"}</span>}
                  {!isDbPlaylist && playlist.followers > 0 && <span>{playlist.followers.toLocaleString()} follower{playlist.followers !== 1 && "s"}</span>}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                  {ytVideoIds.size > 0 && (
                    <button
                      onClick={playAllYt}
                      className="inline-flex items-center gap-2 rounded-full bg-red-500 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-red-500/20 transition-all hover:shadow-red-500/30 hover:scale-[1.02] active:scale-[0.98] press"
                    >
                      <Play className="h-4 w-4" fill="white" />
                      Play All
                    </button>
                  )}
                  {ytVideoIds.size > 0 && (
                    <button
                      onClick={() => {
                        const items = tracks
                          .map((t) => {
                            const k = `${t.name}|${primaryArtist(t.artists)}`;
                            const vid = ytVideoIds.get(k);
                            if (!vid) return null;
                            return {
                              videoId: vid,
                              track: {
                                name: t.name,
                                artistName: primaryArtist(t.artists),
                                releaseName: (t.release ?? null) as string | null,
                                image: (t.image ?? null) as string | null,
                                slug: slugify(`${primaryArtist(t.artists)}-${t.name}`),
                              },
                            };
                          })
                          .filter((x): x is QueueItem => x !== null);
                        if (items.length === 0) { toast("Songs currently unavailable"); return; }
                        items.forEach((item) => yt.addToQueue(item));
                        toast(`Added ${items.length} track${items.length !== 1 ? "s" : ""} to queue`);
                      }}
                      className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] ring-1 ring-white/10 px-5 py-2.5 text-xs font-medium text-muted-foreground transition-all hover:bg-white/[0.1] hover:text-foreground hover:scale-[1.02] active:scale-[0.98] press"
                    >
                      <ListMusic className="h-4 w-4" />
                      Queue All
                    </button>
                  )}
                  {!isDbPlaylist && playlist.url && (
                    <a href={playlist.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-[#1DB954] px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-[#1DB954]/20 transition-all hover:shadow-[#1DB954]/30 hover:scale-[1.02] active:scale-[0.98] press">
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="white"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" /></svg>
                      Open in Spotify
                    </a>
                  )}
                  {isYouTube && playlist.youtubeId && (
                    <a href={`https://music.youtube.com/playlist?list=${playlist.youtubeId}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-[#FF0000] px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-[#FF0000]/20 transition-all hover:shadow-[#FF0000]/30 hover:scale-[1.02] active:scale-[0.98] press">
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="white"><path d="M12 0C5.376 0 0 5.376 0 12s5.376 12 12 12 12-5.376 12-12S18.624 0 12 0zm0 19.104c-3.924 0-7.104-3.18-7.104-7.104S8.076 4.896 12 4.896s7.104 3.18 7.104 7.104-3.18 7.104-7.104 7.104zm0-12.408c-2.928 0-5.304 2.376-5.304 5.304s2.376 5.304 5.304 5.304 5.304-2.376 5.304-5.304-2.376-5.304-5.304-5.304zM10.2 15.3V8.7l5.1 3.3-5.1 3.3z" /></svg>
                      Open in YouTube Music
                    </a>
                  )}
                  {isCustomResolved && (playlist.isOwner || playlist.collaboratorRole === "editor") && (
                    <button
                      onClick={() => setShowAddTrack(!showAddTrack)}
                      className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-accent/20 transition-all hover:shadow-accent/30 hover:scale-[1.02] active:scale-[0.98] press"
                    >
                      <Plus className="h-4 w-4" />
                      Add Tracks
                    </button>
                  )}
                  {inLibrary === true && playlist.isOwner !== false && (
                    <button
                      onClick={toggleVisibility}
                      className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium ring-1 transition-all hover:scale-[1.02] active:scale-[0.98] press ${
                        playlist.isPublic
                          ? "bg-accent/10 ring-accent/30 text-accent hover:bg-accent/20 active:bg-accent/20"
                          : "bg-white/[0.06] ring-white/10 text-muted-foreground hover:bg-white/[0.1] hover:text-foreground active:bg-white/[0.1] active:text-foreground"
                      }`}
                    >
                      {playlist.isPublic ? <Globe className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                      {playlist.isPublic ? "Public" : "Private"}
                    </button>
                  )}
                  {inLibrary === true && (
                    <button
                      onClick={handleDelete}
                      disabled={deleting}
                      className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] ring-1 ring-white/10 px-5 py-2.5 text-xs font-medium text-muted-foreground transition-all hover:bg-destructive/20 hover:text-destructive hover:ring-destructive/30 hover:scale-[1.02] active:scale-[0.98] press disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {deleting ? "Deleting..." : "Delete"}
                    </button>
                  )}
                  {inLibrary === false && !isDbPlaylist && (
                    <button
                      onClick={handleSaveToLibrary}
                      disabled={saving}
                      className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] ring-1 ring-white/10 px-5 py-2.5 text-xs font-medium text-muted-foreground transition-all hover:bg-accent/20 hover:text-accent hover:ring-accent/30 hover:scale-[1.02] active:scale-[0.98] press disabled:opacity-50"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      {saving ? "Saving..." : "Save to Library"}
                    </button>
                  )}
                  {isCustomResolved && (playlist.isOwner || playlist.isCollaborator) && (
                    <button
                      onClick={() => { setShowCollabPanel(!showCollabPanel); if (!friendsLoaded) loadFriends(); }}
                      className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium ring-1 transition-all hover:scale-[1.02] active:scale-[0.98] press ${
                        (playlist.collaborators?.length ?? 0) > 0
                          ? "bg-accent/10 ring-accent/30 text-accent hover:bg-accent/20 active:bg-accent/20"
                          : "bg-white/[0.06] ring-white/10 text-muted-foreground hover:bg-white/[0.1] hover:text-foreground active:bg-white/[0.1] active:text-foreground"
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      Collaborate{(playlist.collaborators?.length ?? 0) > 0 ? ` (${playlist.collaborators!.length})` : ""}
                    </button>
                  )}
                  <RatingButton entityType="playlist" entityId={id} />
                </div>

                {/* Collaborators row */}
                {(playlist.collaborators?.length ?? 0) > 0 && (
                  <div className="mt-3 flex items-center justify-center gap-1">
                    {playlist.collaborators!.map((c) => (
                      <div key={c.userId} className="relative group/collab" title={c.name ?? "Collaborator"}>
                        <div className="h-7 w-7 rounded-full overflow-hidden ring-2 ring-background">
                          {c.image ? (
                            <img src={c.image} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <div className="h-full w-full bg-accent/20 flex items-center justify-center text-[10px] font-bold text-accent">
                              {(c.name ?? "?")[0]}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Add track modal — record crate style */}
          {showAddTrack && isCustomResolved && (playlist?.isOwner || playlist?.collaboratorRole === "editor") && (
            <div className="fixed inset-0 z-50 flex items-center justify-center">
              <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={() => { setShowAddTrack(false); setSearchQuery(""); setSearchResults([]); }} />
              <div className="relative z-10 w-full max-w-lg mx-4 rounded-2xl bg-surface ring-1 ring-border shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 border-b border-border">
                  <div className="flex items-center gap-2">
                    <Disc className="h-4 w-4 text-accent" />
                    <h3 className="text-sm font-bold tracking-tight">Add to Crate</h3>
                  </div>
                  <button onClick={() => { setShowAddTrack(false); setSearchQuery(""); setSearchResults([]); }} className="text-muted-foreground hover:text-foreground active:text-foreground transition-colors p-1.5 rounded-lg hover:bg-white/[0.04] active:bg-white/[0.04]">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="p-4">
                  <div className="relative">
                    <Music className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Search for records..."
                      value={searchQuery}
                      onChange={(e) => handleSearch(e.target.value)}
                      autoFocus
                      className="w-full rounded-xl bg-background py-2.5 pl-10 pr-4 text-sm text-foreground placeholder:text-muted ring-1 ring-border outline-none transition-all focus:ring-accent"
                    />
                  </div>
                </div>
                <div className="px-4 pb-4">
                  {searching && (
                    <div className="flex justify-center py-8">
                      <Disc className="h-5 w-5 animate-spin text-accent" />
                    </div>
                  )}
                  {searchResults.length > 0 && (
                    <div className="max-h-80 overflow-y-auto space-y-0.5">
                      {searchResults.map((t) => (
                        <div key={t.id} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-white/[0.03] active:bg-white/[0.03] transition-colors">
                          {t.image ? (
                            <img src={t.image} alt="" className="h-10 w-10 rounded-lg shrink-0 ring-1 ring-white/[0.06] shadow-md" />
                          ) : (
                            <div className="h-10 w-10 rounded-lg shrink-0 bg-surface-hover flex items-center justify-center">
                              <Music className="h-4 w-4 text-muted" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{t.name}</p>
                            <p className="truncate text-xs text-muted">{t.artists}</p>
                          </div>
                          <button
                            onClick={() => handleAddTrack(t)}
                            disabled={addingTrack === t.id || tracks.some((existing) => existing.spotifyId === t.spotifyId)}
                            className="shrink-0 rounded-full p-2 text-accent ring-1 ring-accent/30 transition-all hover:bg-accent/10 hover:scale-105 active:bg-accent/10 active:scale-95 disabled:opacity-30 disabled:hover:scale-100 press"
                          >
                            {tracks.some((existing) => existing.spotifyId === t.spotifyId) ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Plus className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {!searchQuery && !searching && searchResults.length === 0 && (
                    <div className="flex flex-col items-center py-10 text-muted">
                      <Disc className="h-8 w-8 mb-2 text-muted" />
                      <p className="text-xs">Search Spotify to dig through the crates</p>
                    </div>
                  )}
                  {searchQuery && !searching && searchResults.length === 0 && (
                    <p className="text-xs text-muted text-center py-8">No records found</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Collaborator panel */}
          {showCollabPanel && isCustomResolved && (
            <div className="fixed inset-0 z-50 flex items-center justify-center">
              <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={() => setShowCollabPanel(false)} />
              <div className="relative z-10 w-full max-w-md mx-4 rounded-2xl bg-surface ring-1 ring-border shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 border-b border-border">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-accent" />
                    <h3 className="text-sm font-bold tracking-tight">Collaborators</h3>
                  </div>
                  <button onClick={() => setShowCollabPanel(false)} className="text-muted-foreground hover:text-foreground active:text-foreground transition-colors p-1.5 rounded-lg hover:bg-white/[0.04] active:bg-white/[0.04]">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="p-4 max-h-[60vh] overflow-y-auto space-y-4">
                  {/* Current collaborators */}
                  {(playlist?.collaborators?.length ?? 0) > 0 && (
                    <div>
                      <p className="text-[10px] font-semibold text-muted uppercase tracking-wider mb-2">Members</p>
                      <div className="space-y-2">
                        {playlist!.collaborators!.map((c) => (
                          <div key={c.userId} className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5 ring-1 ring-white/[0.06]">
                            <div className="flex items-center gap-3">
                              <div className="h-8 w-8 rounded-full overflow-hidden ring-1 ring-border/50">
                                {c.image ? (
                                  <img src={c.image} alt="" className="h-full w-full object-cover" />
                                ) : (
                                  <div className="h-full w-full bg-accent/20 flex items-center justify-center text-xs font-bold text-accent">
                                    {(c.name ?? "?")[0]}
                                  </div>
                                )}
                              </div>
                              <div>
                                <p className="text-sm font-medium">{c.name ?? "Unknown"}</p>
                                <p className="text-[10px] text-muted capitalize">{c.role}</p>
                              </div>
                            </div>
                            {playlist?.isOwner && (
                              <button
                                onClick={() => removeCollaborator(c.userId)}
                                disabled={removingCollab === c.userId}
                                className="rounded-full p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 active:text-destructive active:bg-destructive/10 transition-colors disabled:opacity-50 press"
                              >
                                {removingCollab === c.userId ? (
                                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-muted border-t-destructive" />
                                ) : (
                                  <UserMinus className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Add friends as collaborators (owner only) */}
                  {playlist?.isOwner && (
                    <div>
                      <p className="text-[10px] font-semibold text-muted uppercase tracking-wider mb-2">Add Friends</p>
                      {friends.length === 0 && friendsLoaded && (
                        <p className="text-xs text-muted text-center py-4">No friends to add</p>
                      )}
                      {!friendsLoaded && (
                        <div className="flex justify-center py-4">
                          <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-accent" />
                        </div>
                      )}
                      <div className="space-y-2">
                        {friends
                          .filter((f) => !(playlist.collaborators ?? []).some((c) => c.userId === f.id))
                          .map((f) => (
                            <div key={f.id} className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5 ring-1 ring-white/[0.06]">
                              <div className="flex items-center gap-3">
                                <div className="h-8 w-8 rounded-full overflow-hidden ring-1 ring-border/50">
                                  {f.image ? (
                                    <img src={f.image} alt="" className="h-full w-full object-cover" />
                                  ) : (
                                    <div className="h-full w-full bg-purple-500/20 flex items-center justify-center text-xs font-bold text-purple-400">
                                      {(f.name ?? "?")[0]}
                                    </div>
                                  )}
                                </div>
                                <p className="text-sm font-medium">{f.name ?? "Unknown"}</p>
                              </div>
                              <button
                                onClick={() => addCollaborator(f.id)}
                                disabled={addingCollab === f.id}
                                className="rounded-full p-1.5 text-accent hover:bg-accent/10 active:bg-accent/10 transition-colors disabled:opacity-50 press"
                              >
                                {addingCollab === f.id ? (
                                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-border border-t-accent" />
                                ) : (
                                  <UserPlus className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {!playlist?.isOwner && playlist?.isCollaborator && (
                    <div className="text-center py-4">
                      <p className="text-xs text-muted">You&apos;re a collaborator on this playlist</p>
                      <button
                        onClick={async () => {
                          if (!session?.user?.id) return;
                          await removeCollaborator(session.user.id);
                          setShowCollabPanel(false);
                        }}
                        className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/[0.06] ring-1 ring-white/10 px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-destructive/20 hover:text-destructive hover:ring-destructive/30 active:bg-destructive/20 active:text-destructive active:ring-destructive/30 transition-all press"
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                        Leave Playlist
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Tracklist — vinyl sleeve style */}
          <div className="px-4 sm:px-6 pb-6">
            {/* Search/filter bar */}
            {tracks.length > 0 && (
              <div className="relative mt-2 mb-3">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted pointer-events-none" />
                <input
                  type="text"
                  placeholder="Find in playlist..."
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  className="w-full rounded-xl bg-white/[0.04] py-2.5 pl-10 pr-10 text-sm text-foreground placeholder:text-muted ring-1 ring-white/[0.06] outline-none transition-all focus:ring-accent/50 focus:bg-white/[0.06]"
                />
                {filterQuery && (
                  <button
                    onClick={() => setFilterQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground active:text-foreground transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}

            {/* Column headers */}
            <div className="flex items-center gap-3 px-3 py-3 text-[11px] font-semibold text-muted uppercase tracking-widest border-b border-white/[0.06]">
              <span className="w-8 text-center">#</span>
              <span className="w-10" />
              <span className="flex-1">Title</span>
              {tracks.some((t) => t.release && t.release.trim()) && <span className="hidden sm:block w-40 truncate">Release</span>}
              {tracks.some((t) => t.duration_ms > 0) && <span className="w-12 text-right">
                <Clock className="inline h-3.5 w-3.5" />
              </span>}
              <span className="w-8" />
              {isCustomResolved && <span className="w-8" />}
            </div>

            {/* Filter result count */}
            {filterQuery.trim() && (
              <div className="px-3 py-2 text-xs text-muted">
                {filteredTracks.length} of {tracks.length} track{tracks.length !== 1 ? "s" : ""}
              </div>
            )}

            {/* Track rows */}
            {filteredTracks.map((track) => {
              const originalIndex = tracks.indexOf(track);
              const ytKey = `${track.name}|${primaryArtist(track.artists)}`;
              const ytVid = ytVideoIds.get(ytKey);
              const trackSlug = slugify(`${primaryArtist(track.artists)}-${track.name}`);
              const ytIsThis = yt.active && yt.track?.slug === trackSlug;
              return (
              <div key={`${track.id}-${originalIndex}`} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 transition-all group ${ytIsThis ? "bg-red-500/[0.06]" : "hover:bg-accent/[0.04] active:bg-accent/[0.04]"}`}>
                <span className="w-8 text-center text-xs font-mono text-muted tabular-nums">{String(originalIndex + 1).padStart(2, "0")}</span>
                <div className="relative h-10 w-10 shrink-0">
                  {track.image ? (
                    <img src={track.image} alt="" className="h-10 w-10 rounded-lg object-cover ring-1 ring-white/[0.06] shadow-md" />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface ring-1 ring-white/[0.06]">
                      <Music className="h-4 w-4 text-muted" />
                    </div>
                  )}
                  <button
                      onClick={() => {
                        if (ytIsThis) { yt.playing ? yt.pause() : yt.resume(); }
                        else { playTrackYt(track, originalIndex); }
                      }}
                      className={`absolute inset-0 flex items-center justify-center rounded-lg transition-all ${
                        ytIsThis ? "bg-black/40" : "opacity-0 group-hover:opacity-100 group-active:opacity-100 group-hover:bg-black/40 group-active:bg-black/40"
                      }`}
                    >
                      <div className={`flex h-7 w-7 items-center justify-center rounded-full ${ytIsThis ? "bg-red-500" : "bg-foreground/90"}`}>
                        {ytIsThis && yt.playing ? (
                          <Pause className="h-3 w-3 text-white" fill="currentColor" />
                        ) : (
                          <Play className="h-3 w-3 ml-0.5 text-white" fill="currentColor" />
                        )}
                      </div>
                    </button>
                </div>
                <div className="min-w-0 flex-1">
                  <Link href={`/track/${slugify(`${primaryArtist(track.artists)}-${track.name}`)}?track=${encodeURIComponent(track.name)}&artist=${encodeURIComponent(primaryArtist(track.artists))}${track.release ? `&release=${encodeURIComponent(track.release)}` : ""}`} className="truncate text-sm font-medium group-hover:text-accent group-active:text-accent transition-colors block">{track.name}</Link>
                  <span className="truncate text-xs text-muted block">
                    {track.artists.split(/\s*(?:&(?!\s*the\b)|,|\bfeat\.?\b|\bft\.?\b|\bfeaturing\b)\s*/i).filter(Boolean).map((name, i, arr) => (
                      <span key={name.trim()}>
                        {i > 0 && (i === arr.length - 1 ? " & " : ", ")}
                        <Link href={`/artist/${slugify(name.trim())}?name=${encodeURIComponent(name.trim())}`} className="hover:text-accent active:text-accent transition-colors">{titleCase(name.trim())}</Link>
                      </span>
                    ))}
                  </span>
                </div>
                {tracks.some((t) => t.release && t.release.trim()) && (track.release && track.release.trim() ? (
                  <Link href={`/release/${slugify(`${primaryArtist(track.artists)}-${track.release}`)}?release=${encodeURIComponent(track.release)}&artist=${encodeURIComponent(primaryArtist(track.artists))}`} className="hidden sm:block w-40 truncate text-xs text-muted hover:text-accent active:text-accent transition-colors">{track.release}</Link>
                ) : (
                  <span className="hidden sm:block w-40 truncate text-xs text-muted" />
                ))}
                {tracks.some((t) => t.duration_ms > 0) && (
                  <span className="w-12 text-right text-xs font-mono text-muted tabular-nums">{track.duration_ms > 0 ? formatDuration(track.duration_ms) : ""}</span>
                )}
                <div className="w-8 flex justify-center">
                  {ytVid ? (
                    <button
                      onClick={() => {
                        yt.addToQueue({
                          videoId: ytVid,
                          track: {
                            name: track.name,
                            artistName: primaryArtist(track.artists),
                            releaseName: track.release ?? null,
                            image: track.image ?? null,
                            slug: slugify(`${primaryArtist(track.artists)}-${track.name}`),
                          },
                        });
                        toast("Added to queue");
                      }}
                      className="text-muted sm:opacity-0 sm:group-hover:opacity-100 transition-all hover:text-accent active:text-accent rounded-full p-1 hover:bg-accent/10 active:bg-accent/10 press"
                      title="Add to queue"
                    >
                      <ListMusic className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
                {isCustomResolved && (
                  <button
                    onClick={() => handleRemoveTrack(track.id)}
                    className="w-8 flex justify-center text-muted sm:opacity-0 sm:group-hover:opacity-100 transition-all hover:text-red-400 active:text-red-400 rounded-full p-1 hover:bg-red-400/10 active:bg-red-400/10 press"
                    title="Remove track"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              ); })}

            {/* No filter results */}
            {filterQuery.trim() && filteredTracks.length === 0 && tracks.length > 0 && (
              <div className="flex flex-col items-center justify-center py-12 text-muted">
                <Search className="h-8 w-8 mb-2" />
                <p className="text-sm text-muted-foreground">No matches for &ldquo;{filterQuery}&rdquo;</p>
              </div>
            )}

            {/* Empty states */}
            {!loading && tracks.length === 0 && !tracksAvailable && !isDbPlaylist && (
              <div className="flex flex-col items-center justify-center py-16 text-muted">
                <Disc className="h-12 w-12 mb-3" />
                <p className="text-sm font-medium text-muted-foreground">This record is sealed</p>
                <p className="text-xs mt-1">Tracks unavailable for this playlist</p>
                {playlist?.url && <a href={playlist.url} target="_blank" rel="noopener noreferrer" className="mt-3 text-xs text-accent hover:underline active:underline">View on Spotify</a>}
              </div>
            )}

            {!loading && tracks.length === 0 && isDbPlaylist && (
              <div className="flex flex-col items-center justify-center py-16 text-muted">
                <Disc className="h-12 w-12 mb-3" />
                <p className="text-sm font-medium text-muted-foreground">Empty crate</p>
                <p className="text-xs mt-1">Start digging — hit &quot;Add Tracks&quot; to fill this up</p>
              </div>
            )}

            {loading && (
              <div className="flex justify-center py-10">
                <Disc className="h-6 w-6 animate-spin text-accent" />
              </div>
            )}
            <div ref={sentinel} className="h-4" />
          </div>
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
