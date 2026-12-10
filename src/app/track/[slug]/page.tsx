"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/app-shell";
import ExternalLinksBar, { buildExternalLinks } from "@/components/external-links";
import { useImageColors } from "@/lib/use-image-color";
import { Music, Play, Pause, ExternalLink, Disc3, GitBranch, FileText, ListPlus, Check, Plus, X, Loader2, AlertCircle, ArrowLeft } from "lucide-react";
import SaveButton from "@/components/save-button";

function YoutubeIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  );
}
import SyncedLyrics from "@/components/synced-lyrics";
import { useMediaSSE } from "@/lib/use-media-sse";

declare global {
  interface Window {
    YT: typeof YT;
    onYouTubeIframeAPIReady?: () => void;
  }
  namespace YT {
    class Player {
      constructor(el: HTMLElement | string, opts: PlayerOptions);
      destroy(): void;
      getCurrentTime(): number;
      getDuration(): number;
      pauseVideo(): void;
      playVideo(): void;
      getPlayerState(): number;
    }
    interface PlayerOptions {
      videoId?: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: (e: { target: Player }) => void;
        onStateChange?: (e: OnStateChangeEvent) => void;
      };
    }
    interface OnStateChangeEvent { data: number; target: Player; }
    const PlayerState: { UNSTARTED: -1; ENDED: 0; PLAYING: 1; PAUSED: 2; BUFFERING: 3; CUED: 5 };
  }
}

type TrackData = {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  durationMs: number;
  previewUrl: string | null;
  spotifyUrl: string | null;
  itunesUrl: string | null;
  deezerUrl: string | null;
  geniusId: string | null;
  geniusUrl: string | null;
  artist: { id: string; name: string; slug: string; image: string | null };
  album: { id: string; name: string; slug: string; image: string | null } | null;
  trackArtists?: { role: string; artist: { id: string; name: string; slug: string } }[];
};

type GeniusData = {
  song: {
    title: string;
    url: string;
    writersAndProducers: { writers: string[]; producers: string[] };
    relationships: { type: string; songs: { title: string; artist: string; url: string }[] }[];
    releaseDate: string | null;
    description: string | null;
  };
  annotations: { body: string; referentText: string; votes: number }[];
} | null;

export default function TrackPage() {
  return <Suspense><TrackContent /></Suspense>;
}

function AnnotatedLyrics({
  lyrics,
  annotations,
}: {
  lyrics: string;
  annotations: { body: string; referentText: string; votes: number }[];
}) {
  if (!annotations.length) return <>{lyrics}</>;

  const matches: { start: number; end: number; index: number }[] = [];
  annotations.forEach((ann, i) => {
    if (!ann.referentText) return;
    const idx = lyrics.toLowerCase().indexOf(ann.referentText.toLowerCase());
    if (idx !== -1) {
      matches.push({ start: idx, end: idx + ann.referentText.length, index: i });
    }
  });
  matches.sort((a, b) => a.start - b.start);

  const cleaned: typeof matches = [];
  for (const m of matches) {
    if (cleaned.length === 0 || m.start >= cleaned[cleaned.length - 1].end) {
      cleaned.push(m);
    }
  }

  type Segment = { text: string; annotationIndex: number | null };
  const segments: Segment[] = [];
  let cursor = 0;
  for (const m of cleaned) {
    if (m.start > cursor) {
      segments.push({ text: lyrics.slice(cursor, m.start), annotationIndex: null });
    }
    segments.push({ text: lyrics.slice(m.start, m.end), annotationIndex: m.index });
    cursor = m.end;
  }
  if (cursor < lyrics.length) {
    segments.push({ text: lyrics.slice(cursor), annotationIndex: null });
  }

  return (
    <>
      {segments.map((seg, i) => {
        if (seg.annotationIndex === null) return <span key={i}>{seg.text}</span>;
        const ann = annotations[seg.annotationIndex];
        return (
          <span key={i} className="group/ann relative inline">
            <span
              className="border-b-2 transition-colors cursor-help"
              style={{
                borderColor: "rgba(184,166,126,0.3)",
              }}
              onMouseEnter={(e) => {
                const el = e.currentTarget;
                el.style.borderColor = "#b8a67e";
                el.style.backgroundColor = "rgba(184,166,126,0.15)";
                el.style.borderRadius = "2px";
              }}
              onMouseLeave={(e) => {
                const el = e.currentTarget;
                el.style.borderColor = "rgba(184,166,126,0.3)";
                el.style.backgroundColor = "transparent";
                el.style.borderRadius = "";
              }}
            >
              {seg.text}
            </span>
            <span
              className="pointer-events-none opacity-0 group-hover/ann:pointer-events-auto group-hover/ann:opacity-100 transition-opacity duration-200 absolute left-0 top-full z-50 mt-1 w-72 sm:w-80 rounded-xl px-4 py-3 text-sm leading-relaxed shadow-xl"
              style={{
                backgroundColor: "#1a1510",
                border: "1px solid #3a3425",
                color: "#e8e0d0",
                whiteSpace: "normal",
              }}
            >
              <span className="block text-xs font-semibold uppercase tracking-widest mb-1.5" style={{ color: "#b8a67e" }}>
                Annotation
              </span>
              {ann.body.length > 400 ? ann.body.slice(0, 400) + "…" : ann.body}
              {ann.votes > 0 && (
                <span className="block text-xs mt-2" style={{ color: "#6b6355" }}>
                  {ann.votes} upvote{ann.votes !== 1 ? "s" : ""}
                </span>
              )}
            </span>
          </span>
        );
      })}
    </>
  );
}

function TrackContent() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [track, setTrack] = useState<TrackData | null>(null);
  const [loading, setLoading] = useState(true);
  const prevSlug = useRef<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);
  const [genius, setGenius] = useState<GeniusData>(null);
  const [geniusLoading, setGeniusLoading] = useState(false);
  const [lyrics, setLyrics] = useState<string | null>(null);
  const [syncedLyrics, setSyncedLyrics] = useState<string | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"details" | "connections">("details");
  const artColors = useImageColors(track?.image ?? track?.album?.image);

  const sseState = useMediaSSE();
  const isLive = (() => {
    if (!track || !sseState?.track || !sseState?.artist) return false;
    const n = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    const st = n(sseState.track), sa = n(sseState.artist);
    const tt = n(track.name), ta = n(track.artist.name);
    return (st.includes(tt) || tt.includes(st)) && (sa.includes(ta) || ta.includes(sa));
  })();

  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false);
  const [customPlaylists, setCustomPlaylists] = useState<{ id: string; name: string; image: string | null; source: string }[]>([]);
  const [playlistsLoading, setPlaylistsLoading] = useState(false);
  const [addingToPlaylist, setAddingToPlaylist] = useState<string | null>(null);
  const [addedToPlaylist, setAddedToPlaylist] = useState<Set<string>>(new Set());
  const [creatingNew, setCreatingNew] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [previewAvailable, setPreviewAvailable] = useState(false);
  const [youtubeVideoId, setYoutubeVideoId] = useState<string | null>(null);
  const [youtubeLoading, setYoutubeLoading] = useState(false);
  const [showYoutubePlayer, setShowYoutubePlayer] = useState(false);
  const [showYoutubeCorrect, setShowYoutubeCorrect] = useState(false);
  const [youtubeCorrectUrl, setYoutubeCorrectUrl] = useState("");
  const [youtubeSaving, setYoutubeSaving] = useState(false);
  const [ytPlaying, setYtPlaying] = useState(false);
  const [ytPosition, setYtPosition] = useState(0);
  const [ytDuration, setYtDuration] = useState(0);
  const ytPlayerRef = useRef<YT.Player | null>(null);
  const ytContainerRef = useRef<HTMLDivElement>(null);
  const ytPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const ytScrobbled = useRef(false);
  const openPlaylistPicker = async () => {
    setShowPlaylistPicker(true);
    if (customPlaylists.length > 0) return;
    setPlaylistsLoading(true);
    try {
      const res = await fetch("/api/library");
      if (res.ok) {
        const d = await res.json();
        setCustomPlaylists(
          (d.playlists ?? []).filter((p: { source: string }) => p.source === "custom")
        );
      }
    } catch {}
    setPlaylistsLoading(false);
  };

  const handleAddToPlaylist = async (playlistId: string) => {
    if (!track || addingToPlaylist) return;
    setAddingToPlaylist(playlistId);
    try {
      const res = await fetch(`/api/playlists/${playlistId}/tracks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tracks: [{
            trackName: track.name,
            artist: track.artist.name,
            album: track.album?.name,
            image: track.image ?? track.album?.image,
            duration: track.durationMs,
            spotifyId: track.id,
            url: track.spotifyUrl,
          }],
        }),
      });
      if (res.ok) {
        setAddedToPlaylist((prev) => new Set(prev).add(playlistId));
      }
    } catch {}
    setAddingToPlaylist(null);
  };

  const handleCreateAndAdd = async () => {
    if (!newPlaylistName.trim() || !track) return;
    setCreatingNew(true);
    try {
      const res = await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newPlaylistName.trim() }),
      });
      if (res.ok) {
        const d = await res.json();
        const newPl = { id: d.playlist.id, name: d.playlist.name, image: null, source: "custom" };
        setCustomPlaylists((prev) => [newPl, ...prev]);
        await handleAddToPlaylist(newPl.id);
        setNewPlaylistName("");
      }
    } catch {}
    setCreatingNew(false);
  };

  useEffect(() => {
    if (track && prevSlug.current === slug) {
      setLoading(false);
      return;
    }
    prevSlug.current = slug;

    const trackName = searchParams.get("track");
    const artistName = searchParams.get("artist");
    const albumName = searchParams.get("album");

    const hintParams = new URLSearchParams();
    if (trackName) hintParams.set("track", trackName);
    if (artistName) hintParams.set("artist", artistName);
    if (albumName) hintParams.set("album", albumName);
    const hintQs = hintParams.toString();

    fetch(`/api/music/track/${slug}${hintQs ? `?${hintQs}` : ""}`)
      .then(async (r) => {
        if (r.ok) return r.json();
        if (r.status === 404 && trackName && artistName) {
          const resolveParams = new URLSearchParams({ track: trackName, artist: artistName, type: "track" });
          if (albumName) resolveParams.set("album", albumName);
          const resolveRes = await fetch(`/api/music/resolve?${resolveParams}`);
          if (resolveRes.ok) {
            const retryRes = await fetch(`/api/music/track/${slug}`);
            if (retryRes.ok) return retryRes.json();
          }
        }
        setNotFound(true); setLoading(false); return null;
      })
      .then((d) => {
        if (d) setTrack(d.track);
        setLoading(false);
      })
      .catch(() => { setNotFound(true); setLoading(false); });
  }, [slug, searchParams]);

  useEffect(() => {
    if (!track?.geniusId) return;
    setGeniusLoading(true);
    fetch(`/api/music/genius/${track.geniusId}`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d) setGenius(d); })
      .catch(() => {})
      .finally(() => setGeniusLoading(false));
  }, [track?.geniusId]);

  useEffect(() => {
    if (!track) return;
    setLyricsLoading(true);
    fetch(`/api/music/lyrics/${slug}`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => {
        if (d?.lyrics) setLyrics(d.lyrics);
        if (d?.syncedLyrics) setSyncedLyrics(d.syncedLyrics);
      })
      .catch(() => {})
      .finally(() => setLyricsLoading(false));
  }, [track, slug]);

  useEffect(() => {
    if (!track?.id) return;
    setYoutubeLoading(true);
    fetch(`/api/music/youtube?trackId=${track.id}`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.videoId) setYoutubeVideoId(d.videoId); })
      .catch(() => {})
      .finally(() => setYoutubeLoading(false));
  }, [track?.id]);

  // YouTube IFrame Player API — provides playback position for lyrics, media status, scrobbling
  const pushMediaStatus = useCallback((state: "playing" | "paused" | "stopped", pos: number, dur: number) => {
    if (!track) return;
    fetch("/api/media-status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        track: track.name,
        artist: track.artist.name,
        album: track.album?.name ?? null,
        image: track.image ?? track.album?.image ?? null,
        playbackStatus: state,
        position: pos,
        duration: dur,
        volume: null,
        controls: null,
        app: "YouTube",
        audioDevice: null,
      }),
    }).catch(() => {});
  }, [track]);

  useEffect(() => {
    if (!youtubeVideoId || !showYoutubePlayer || !ytContainerRef.current) return;

    // Load YT IFrame API script if not already loaded
    const loadApi = (): Promise<void> => {
      if (window.YT?.Player) return Promise.resolve();
      return new Promise((resolve) => {
        if (document.querySelector('script[src*="youtube.com/iframe_api"]')) {
          const check = setInterval(() => { if (window.YT?.Player) { clearInterval(check); resolve(); } }, 100);
          return;
        }
        const prev = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(); };
        const tag = document.createElement("script");
        tag.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(tag);
      });
    };

    let player: YT.Player | null = null;
    let destroyed = false;

    loadApi().then(() => {
      if (destroyed || !ytContainerRef.current) return;
      player = new window.YT.Player(ytContainerRef.current, {
        videoId: youtubeVideoId,
        height: "1",
        width: "1",
        playerVars: { autoplay: 1, controls: 0, rel: 0, modestbranding: 1 },
        events: {
          onStateChange: (e: YT.OnStateChangeEvent) => {
            if (destroyed) return;
            const s = e.data;
            if (s === window.YT.PlayerState.PLAYING) {
              setYtPlaying(true);
              const dur = player?.getDuration?.() ?? 0;
              if (dur > 0) setYtDuration(dur);
            } else if (s === window.YT.PlayerState.PAUSED) {
              setYtPlaying(false);
            } else if (s === window.YT.PlayerState.ENDED) {
              setYtPlaying(false);
              pushMediaStatus("stopped", 0, 0);
            }
          },
          onReady: () => {
            if (destroyed || !player) return;
            const dur = player.getDuration?.() ?? 0;
            if (dur > 0) setYtDuration(dur);
            ytPlayerRef.current = player;
          },
        },
      });
    });

    return () => {
      destroyed = true;
      if (ytPollRef.current) { clearInterval(ytPollRef.current); ytPollRef.current = null; }
      try { player?.destroy(); } catch {}
      ytPlayerRef.current = null;
      setYtPlaying(false);
      setYtPosition(0);
      setYtDuration(0);
      pushMediaStatus("stopped", 0, 0);
    };
  }, [youtubeVideoId, showYoutubePlayer]);

  // Poll YT player position every second
  useEffect(() => {
    if (ytPollRef.current) { clearInterval(ytPollRef.current); ytPollRef.current = null; }
    if (!ytPlaying || !ytPlayerRef.current) return;

    ytPollRef.current = setInterval(() => {
      const p = ytPlayerRef.current;
      if (!p?.getCurrentTime || !p?.getDuration) return;
      const pos = p.getCurrentTime();
      const dur = p.getDuration();
      setYtPosition(pos);
      if (dur > 0) setYtDuration(dur);
      pushMediaStatus("playing", pos, dur);

      // Scrobble after 50% played
      if (!ytScrobbled.current && dur > 0 && pos > dur * 0.5 && track) {
        ytScrobbled.current = true;
        fetch("/api/scrobble", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            track: track.name,
            artist: track.artist.name,
            album: track.album?.name ?? null,
            image: track.image ?? track.album?.image ?? null,
            duration: Math.round(dur * 1000),
            source: "youtube",
          }),
        }).catch(() => {});
      }
    }, 1000);

    return () => { if (ytPollRef.current) { clearInterval(ytPollRef.current); ytPollRef.current = null; } };
  }, [ytPlaying, track, pushMediaStatus]);

  // Reset scrobble flag when video changes
  useEffect(() => { ytScrobbled.current = false; }, [youtubeVideoId]);

  const stopYoutubePlayer = useCallback(() => {
    try { ytPlayerRef.current?.pauseVideo(); } catch {}
    setShowYoutubePlayer(false);
  }, []);

  const handleYoutubeCorrect = async () => {
    if (!track || !youtubeCorrectUrl.trim()) return;
    setYoutubeSaving(true);
    try {
      const res = await fetch("/api/music/youtube", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackId: track.id, videoId: youtubeCorrectUrl.trim() }),
      });
      if (res.ok) {
        const d = await res.json();
        setYoutubeVideoId(d.videoId);
        setShowYoutubeCorrect(false);
        setYoutubeCorrectUrl("");
      }
    } catch {}
    setYoutubeSaving(false);
  };

  useEffect(() => {
    if (!track?.previewUrl) { setPreviewAvailable(false); return; }
    const a = new Audio();
    a.src = track.previewUrl;
    const onCanPlay = () => { setPreviewAvailable(true); a.removeEventListener("canplaythrough", onCanPlay); a.removeEventListener("error", onError); };
    const onError = () => { setPreviewAvailable(false); a.removeEventListener("canplaythrough", onCanPlay); a.removeEventListener("error", onError); };
    a.addEventListener("canplaythrough", onCanPlay);
    a.addEventListener("error", onError);
    a.load();
    return () => { a.removeEventListener("canplaythrough", onCanPlay); a.removeEventListener("error", onError); };
  }, [track?.previewUrl]);

  useEffect(() => {
    return () => { audio?.pause(); };
  }, [audio]);

  const togglePreview = () => {
    if (!track?.previewUrl) return;
    if (audio) {
      if (playing) { audio.pause(); setPlaying(false); }
      else { audio.play().catch(() => setPlaying(false)); setPlaying(true); }
    } else {
      const a = new Audio(track.previewUrl);
      a.addEventListener("ended", () => setPlaying(false));
      a.addEventListener("error", () => setPlaying(false));
      a.play().catch(() => setPlaying(false));
      setAudio(a);
      setPlaying(true);
    }
  };

  if (loading) return (
    <AppShell>
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-accent" />
      </div>
    </AppShell>
  );

  if (notFound || !track) return (
    <AppShell>
      <div className="flex flex-col items-center justify-center py-20 text-muted">
        <div className="mb-4 h-24 w-24 rounded-full bg-surface flex items-center justify-center ring-1 ring-border">
          <Music className="h-10 w-10" />
        </div>
        <p className="text-lg font-medium text-foreground">Track not found</p>
        <p className="mt-1 text-sm">This record isn&apos;t in our collection</p>
        <Link href="/discover" className="mt-4 text-sm text-accent hover:underline">Search the catalogue</Link>
      </div>
    </AppShell>
  );

  const displayImage = track.image ?? track.album?.image;
  const externalLinks = buildExternalLinks(track);

  const relationshipLabels: Record<string, string> = {
    samples: "Samples",
    sampled_in: "Sampled in",
    interpolates: "Interpolates",
    interpolated_by: "Interpolated by",
    cover_of: "Cover of",
    covered_by: "Covered by",
    remix_of: "Remix of",
    remixed_by: "Remixed by",
    live_version_of: "Live version of",
    performed_live_as: "Performed live as",
    translation_of: "Translation of",
    translations: "Translations",
  };

  return (
    <AppShell>
      {artColors && (
        <div
          className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-1000"
          style={{
            background: [
              `radial-gradient(ellipse 80% 80% at 20% 0%, rgba(${artColors.primary}, 0.35) 0%, transparent 70%)`,
              `radial-gradient(ellipse 70% 70% at 80% 0%, rgba(${artColors.secondary}, 0.3) 0%, transparent 70%)`,
              `radial-gradient(ellipse 60% 60% at 50% 10%, rgba(${artColors.tertiary}, 0.2) 0%, transparent 60%)`,
            ].join(", "),
          }}
        />
      )}
      <div className="relative z-10 flex flex-col items-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-3xl">
          <button onClick={() => router.back()} className="mb-6 flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>

          {/* === VINYL RECORD HERO === */}
          <div className="flex flex-col sm:flex-row gap-8 items-center sm:items-start">

            {/* Vinyl record */}
            <div className="shrink-0 relative">
              {/* Outer vinyl disc */}
              <div
                className={`relative h-56 w-56 sm:h-64 sm:w-64 rounded-full ${playing ? "animate-[spin_8s_linear_infinite]" : ""}`}
                style={{
                  background: `
                    radial-gradient(circle at center, transparent 36%, #18181b 37%, #18181b 38%, transparent 39%),
                    radial-gradient(circle at center, transparent 44%, #1f1f23 44.5%, #1f1f23 45%, transparent 45.5%),
                    radial-gradient(circle at center, transparent 52%, #18181b 52.5%, #18181b 53%, transparent 53.5%),
                    radial-gradient(circle at center, transparent 60%, #1f1f23 60.5%, #1f1f23 61%, transparent 61.5%),
                    radial-gradient(circle at center, transparent 68%, #18181b 68.5%, #18181b 69%, transparent 69.5%),
                    radial-gradient(circle at center, transparent 76%, #1f1f23 76.5%, #1f1f23 77%, transparent 77.5%),
                    radial-gradient(circle at center, transparent 84%, #18181b 84.5%, #18181b 85%, transparent 85.5%),
                    radial-gradient(circle at center, transparent 92%, #1f1f23 92.5%, #1f1f23 93%, transparent 93.5%),
                    radial-gradient(circle, #111113 98%, #09090b 100%)
                  `,
                  boxShadow: "0 0 0 1px #1f1f23, 0 8px 32px rgba(0,0,0,0.5)",
                }}
              >
                {/* Center label (album art) */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="h-[42%] w-[42%] rounded-full overflow-hidden ring-2 ring-[#2a2a2e] shadow-inner">
                    {displayImage ? (
                      <img src={displayImage} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full bg-surface flex items-center justify-center">
                        <Music className="h-8 w-8 text-muted" />
                      </div>
                    )}
                  </div>
                </div>

                {/* Spindle hole */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-background ring-1 ring-[#2a2a2e]" />
              </div>

              {/* Play/Pause overlay */}
              {previewAvailable && (
                <button
                  onClick={togglePreview}
                  className="absolute inset-0 flex items-center justify-center rounded-full bg-black/0 hover:bg-black/30 transition-colors group"
                >
                  <div className="h-12 w-12 rounded-full bg-accent/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg backdrop-blur-sm">
                    {playing ? (
                      <Pause className="h-5 w-5 text-white" fill="white" />
                    ) : (
                      <Play className="h-5 w-5 text-white ml-0.5" fill="white" />
                    )}
                  </div>
                </button>
              )}
            </div>

            {/* Track info — record sleeve style */}
            <div className="flex-1 text-center sm:text-left sm:pt-4">
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight mb-3">
                {track.name}
              </h1>
              <p className="text-lg text-muted-foreground">
                {(track.trackArtists && track.trackArtists.length > 0
                  ? track.trackArtists.map((ta) => ta.artist)
                  : [track.artist]
                ).map((a, i, arr) => (
                  <span key={a.slug}>
                    {i > 0 && (i === arr.length - 1 ? " & " : ", ")}
                    <Link href={`/artist/${a.slug}`} className="hover:text-foreground transition-colors underline underline-offset-4 decoration-border hover:decoration-accent">
                      {a.name}
                    </Link>
                  </span>
                ))}
              </p>
              {track.album && (
                <p className="text-sm text-muted mt-1.5">
                  from{" "}
                  <Link href={`/album/${track.album.slug}`} className="hover:text-foreground transition-colors underline underline-offset-4 decoration-border hover:decoration-accent italic">
                    {track.album.name}
                  </Link>
                </p>
              )}
              {track.durationMs > 0 && (
                <p className="text-xs text-muted mt-3 font-mono tracking-wider">
                  {Math.floor(track.durationMs / 60000)}:{String(Math.floor((track.durationMs % 60000) / 1000)).padStart(2, "0")}
                </p>
              )}

              {/* Preview button (mobile / no-hover fallback) */}
              {previewAvailable && (
                <button
                  onClick={togglePreview}
                  className="mt-5 sm:hidden inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover shadow-md"
                >
                  {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {playing ? "Pause" : "Play Preview"}
                </button>
              )}

              {/* Save + Add to playlist + External links */}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                {track && (
                  <SaveButton
                    type="track"
                    entityId={track.id}
                    name={track.name}
                    artist={track.artist.name}
                    image={track.image ?? undefined}
                    slug={track.slug}
                  />
                )}
                <button
                  onClick={openPlaylistPicker}
                  className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ring-1 ring-border text-muted-foreground hover:text-foreground hover:bg-white/[0.04] transition-all"
                >
                  <ListPlus className="h-4 w-4" />
                  Add to Playlist
                </button>
              </div>
              <ExternalLinksBar links={externalLinks} className="mt-3" />
            </div>
          </div>

          {/* === YOUTUBE PLAYER === */}
          {(youtubeVideoId || youtubeLoading) && (
            <div className="mt-10">
              <button
                onClick={() => !showYoutubePlayer && youtubeVideoId && setShowYoutubePlayer(true)}
                className="flex items-center gap-3 mb-4 w-full group cursor-pointer"
              >
                <div className="h-px flex-1 bg-border" />
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted flex items-center gap-2 group-hover:text-foreground transition-colors">
                  <YoutubeIcon className="h-3.5 w-3.5 text-red-500" />
                  Listen
                  {!showYoutubePlayer && youtubeVideoId && (
                    <Play className="h-3 w-3 text-muted group-hover:text-red-500 transition-colors" />
                  )}
                </h2>
                <div className="h-px flex-1 bg-border" />
              </button>

              {youtubeLoading && !youtubeVideoId && (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-accent" />
                </div>
              )}

              {/* Hidden YT Player API container — always present when playing */}
              {youtubeVideoId && showYoutubePlayer && (
                <div className="h-0 w-0 overflow-hidden absolute pointer-events-none">
                  <div ref={ytContainerRef} />
                </div>
              )}

              {youtubeVideoId && showYoutubePlayer && (
                <div className="space-y-3">
                  {/* Now-playing bar with progress */}
                  <div className="rounded-2xl bg-surface ring-1 ring-border overflow-hidden">
                    <div className="p-4 flex items-center gap-4">
                      <button
                        onClick={() => { try { ytPlaying ? ytPlayerRef.current?.pauseVideo() : ytPlayerRef.current?.playVideo(); } catch {} }}
                        className="h-10 w-10 rounded-xl bg-red-500/10 flex items-center justify-center ring-1 ring-red-500/20 hover:bg-red-500/20 transition-colors shrink-0"
                      >
                        {ytPlaying ? (
                          <Pause className="h-4 w-4 text-red-500" fill="currentColor" />
                        ) : (
                          <Play className="h-4 w-4 text-red-500 ml-0.5" fill="currentColor" />
                        )}
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">{ytPlaying ? "Now playing" : "Paused"}</p>
                        <p className="text-xs text-muted mt-0.5">
                          {ytDuration > 0
                            ? `${Math.floor(ytPosition / 60)}:${String(Math.floor(ytPosition % 60)).padStart(2, "0")} / ${Math.floor(ytDuration / 60)}:${String(Math.floor(ytDuration % 60)).padStart(2, "0")}`
                            : "via YouTube"}
                        </p>
                      </div>
                      <button
                        onClick={stopYoutubePlayer}
                        className="text-muted hover:text-foreground transition-colors p-1.5 rounded-lg hover:bg-white/[0.04]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    {ytDuration > 0 && (
                      <div className="h-1 bg-white/[0.06]">
                        <div
                          className="h-full bg-red-500 transition-[width] duration-1000 ease-linear"
                          style={{ width: `${(ytPosition / ytDuration) * 100}%` }}
                        />
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-4">
                    <button
                      onClick={() => setShowYoutubeCorrect(!showYoutubeCorrect)}
                      className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors"
                    >
                      <AlertCircle className="h-3 w-3" />
                      Wrong track?
                    </button>
                  </div>

                  {showYoutubeCorrect && (
                    <div className="rounded-xl bg-surface ring-1 ring-border p-4 space-y-3">
                      <p className="text-xs text-muted">Paste the correct YouTube or YouTube Music URL:</p>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={youtubeCorrectUrl}
                          onChange={(e) => setYoutubeCorrectUrl(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter") handleYoutubeCorrect(); }}
                          placeholder="https://music.youtube.com/watch?v=..."
                          className="flex-1 rounded-xl bg-background py-2 px-3 text-sm text-foreground placeholder:text-muted ring-1 ring-border outline-none transition-all focus:ring-accent"
                        />
                        <button
                          onClick={handleYoutubeCorrect}
                          disabled={!youtubeCorrectUrl.trim() || youtubeSaving}
                          className="shrink-0 rounded-xl bg-accent px-3 py-2 text-sm font-medium text-white transition-all hover:opacity-90 disabled:opacity-30"
                        >
                          {youtubeSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* === PLAYLIST PICKER MODAL === */}
          {showPlaylistPicker && (
            <div className="fixed inset-0 z-50 flex items-center justify-center">
              <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={() => setShowPlaylistPicker(false)} />
              <div className="relative z-10 w-full max-w-sm mx-4 rounded-2xl bg-surface ring-1 ring-border shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 border-b border-border">
                  <div className="flex items-center gap-2">
                    <ListPlus className="h-4 w-4 text-accent" />
                    <h3 className="text-sm font-bold tracking-tight">Add to Playlist</h3>
                  </div>
                  <button onClick={() => setShowPlaylistPicker(false)} className="text-muted-foreground hover:text-foreground transition-colors p-1.5 rounded-lg hover:bg-white/[0.04]">
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Create new playlist inline */}
                <div className="px-4 pt-4 pb-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="New playlist name..."
                      value={newPlaylistName}
                      onChange={(e) => setNewPlaylistName(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") handleCreateAndAdd(); }}
                      className="flex-1 rounded-xl bg-background py-2 px-3 text-sm text-foreground placeholder:text-muted ring-1 ring-border outline-none transition-all focus:ring-accent"
                    />
                    <button
                      onClick={handleCreateAndAdd}
                      disabled={!newPlaylistName.trim() || creatingNew}
                      className="shrink-0 rounded-xl bg-accent px-3 py-2 text-sm font-medium text-white transition-all hover:opacity-90 disabled:opacity-30"
                    >
                      {creatingNew ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {/* Playlist list */}
                <div className="px-4 pb-4">
                  {playlistsLoading && (
                    <div className="flex justify-center py-8">
                      <Loader2 className="h-5 w-5 animate-spin text-accent" />
                    </div>
                  )}
                  {!playlistsLoading && customPlaylists.length === 0 && (
                    <div className="flex flex-col items-center py-8 text-muted">
                      <Music className="h-8 w-8 mb-2" />
                      <p className="text-xs">No custom playlists yet</p>
                      <p className="text-xs mt-1">Create one above</p>
                    </div>
                  )}
                  {customPlaylists.length > 0 && (
                    <div className="max-h-64 overflow-y-auto space-y-0.5 mt-2">
                      {customPlaylists.map((pl) => {
                        const added = addedToPlaylist.has(pl.id);
                        const adding = addingToPlaylist === pl.id;
                        return (
                          <button
                            key={pl.id}
                            onClick={() => !added && handleAddToPlaylist(pl.id)}
                            disabled={added || adding}
                            className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-white/[0.03] transition-colors text-left disabled:opacity-60"
                          >
                            {pl.image ? (
                              <img src={pl.image} alt="" className="h-10 w-10 rounded-lg shrink-0 ring-1 ring-white/[0.06] shadow-md object-cover" />
                            ) : (
                              <div className="h-10 w-10 rounded-lg shrink-0 bg-surface-hover flex items-center justify-center ring-1 ring-white/[0.06]">
                                <Music className="h-4 w-4 text-muted" />
                              </div>
                            )}
                            <span className="flex-1 truncate text-sm font-medium">{pl.name}</span>
                            {adding ? (
                              <Loader2 className="h-4 w-4 animate-spin text-accent shrink-0" />
                            ) : added ? (
                              <Check className="h-4 w-4 text-green-400 shrink-0" />
                            ) : (
                              <Plus className="h-4 w-4 text-muted shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* === TAB BAR === */}
          {genius?.song && genius.song.relationships.length > 0 && (
            <div className="mt-12 flex items-center gap-1 p-1 rounded-full bg-surface/60 ring-1 ring-border backdrop-blur-sm w-fit mx-auto">
              <button
                onClick={() => setActiveTab("details")}
                className={`flex items-center gap-2 px-5 py-2 rounded-full text-sm font-medium transition-all ${
                  activeTab === "details"
                    ? "bg-accent text-white shadow-md"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                Details
              </button>
              <button
                onClick={() => setActiveTab("connections")}
                className={`flex items-center gap-2 px-5 py-2 rounded-full text-sm font-medium transition-all ${
                  activeTab === "connections"
                    ? "bg-accent text-white shadow-md"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <GitBranch className="h-3.5 w-3.5" />
                Connections
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                  activeTab === "connections" ? "bg-white/20" : "bg-border"
                }`}>
                  {genius.song.relationships.reduce((sum, r) => sum + r.songs.length, 0)}
                </span>
              </button>
            </div>
          )}

          {/* === GENIUS LOADING === */}
          {geniusLoading && (
            <div className="mt-10 flex justify-center">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
            </div>
          )}

          {/* === DETAILS TAB === */}
          {activeTab === "details" && (
            <>
              {/* === LYRICS — LINER NOTES === */}
              {lyricsLoading && !lyrics && (
                <div className="mt-10 flex items-center gap-2 text-sm text-muted">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted border-t-accent" />
                  Loading liner notes...
                </div>
              )}

              {(lyrics || syncedLyrics) && (
                <div className="mt-12">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="h-px flex-1 bg-border" />
                    <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">
                      {syncedLyrics ? "Lyrics" : "Liner Notes"}
                    </h2>
                    <div className="h-px flex-1 bg-border" />
                  </div>
                  <div
                    className="rounded-2xl p-6 sm:p-8"
                    style={{
                      backgroundColor: "#1a1915",
                      border: "1px solid #2a2820",
                    }}
                  >
                    {syncedLyrics ? (
                      <SyncedLyrics
                        syncedLyrics={syncedLyrics}
                        plainLyrics={lyrics}
                        trackName={track!.name}
                        artistName={track!.artist.name}
                        annotations={genius?.annotations}
                        isLive={isLive}
                      />
                    ) : (
                      <div className="whitespace-pre-wrap font-sans text-sm leading-relaxed" style={{ color: "#d4cfc0" }}>
                        <AnnotatedLyrics
                          lyrics={lyrics!}
                          annotations={genius?.annotations ?? []}
                        />
                      </div>
                    )}
                    <div className="flex items-center gap-2 mt-4">
                      {track?.geniusUrl && (
                        <p className="text-xs" style={{ color: "#6b6355" }}>
                          Lyrics via{" "}
                          <a href={track.geniusUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:opacity-80" style={{ color: "#b8a67e" }}>
                            Genius
                          </a>
                        </p>
                      )}
                      {syncedLyrics && (
                        <p className="text-xs" style={{ color: "#6b6355" }}>
                          {track?.geniusUrl ? "· " : ""}Synced by{" "}
                          <a href="https://lrclib.net" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:opacity-80" style={{ color: "#b8a67e" }}>
                            LRCLIB
                          </a>
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* === CREDITS === */}
              {genius?.song && (
                <div className="mt-12 space-y-10">
                  {(genius.song.writersAndProducers.writers.length > 0 || genius.song.writersAndProducers.producers.length > 0) && (
                    <div>
                      <div className="flex items-center gap-3 mb-4">
                        <div className="h-px flex-1 bg-border" />
                        <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">Credits</h2>
                        <div className="h-px flex-1 bg-border" />
                      </div>
                      <div className="rounded-2xl bg-surface ring-1 ring-border p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
                        {genius.song.writersAndProducers.writers.length > 0 && (
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted mb-2">Written by</p>
                            <div className="space-y-1">
                              {genius.song.writersAndProducers.writers.map((w, i) => (
                                <p key={i} className="text-sm text-muted-foreground">{w}</p>
                              ))}
                            </div>
                          </div>
                        )}
                        {genius.song.writersAndProducers.producers.length > 0 && (
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted mb-2">Produced by</p>
                            <div className="space-y-1">
                              {genius.song.writersAndProducers.producers.map((p, i) => (
                                <p key={i} className="text-sm text-muted-foreground">{p}</p>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                </div>
              )}
            </>
          )}

          {/* === CONNECTIONS TAB — Musical DNA Web === */}
          {activeTab === "connections" && genius?.song && genius.song.relationships.length > 0 && (
            <div className="mt-12">
              {/* Central node visualization */}
              <div className="relative flex flex-col items-center mb-10">
                {/* The current track as central hub */}
                <div className="relative z-10 flex flex-col items-center">
                  <div className="h-16 w-16 rounded-full overflow-hidden ring-2 ring-accent shadow-lg shadow-accent/20">
                    {displayImage ? (
                      <img src={displayImage} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full bg-surface flex items-center justify-center">
                        <Disc3 className="h-6 w-6 text-muted" />
                      </div>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-semibold text-center">{track.name}</p>
                  <p className="text-xs text-muted">{track.artist.name}</p>
                </div>
                {/* Radiating lines */}
                <div className="absolute top-8 left-1/2 -translate-x-1/2 w-64 h-64 pointer-events-none">
                  {genius.song.relationships.map((_, i) => {
                    const angle = (i / genius.song.relationships.length) * 360;
                    return (
                      <div
                        key={i}
                        className="absolute top-1/2 left-1/2 h-px w-24 origin-left opacity-20"
                        style={{
                          transform: `rotate(${angle}deg)`,
                          background: "linear-gradient(to right, var(--color-accent), transparent)",
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Relationship groups as orbital rings */}
              <div className="space-y-6">
                {genius.song.relationships.map((rel, relIdx) => {
                  const colors = [
                    { accent: "#ef4444", bg: "rgba(239,68,68,0.08)", ring: "rgba(239,68,68,0.2)" },
                    { accent: "#8b5cf6", bg: "rgba(139,92,246,0.08)", ring: "rgba(139,92,246,0.2)" },
                    { accent: "#06b6d4", bg: "rgba(6,182,212,0.08)", ring: "rgba(6,182,212,0.2)" },
                    { accent: "#f59e0b", bg: "rgba(245,158,11,0.08)", ring: "rgba(245,158,11,0.2)" },
                    { accent: "#10b981", bg: "rgba(16,185,129,0.08)", ring: "rgba(16,185,129,0.2)" },
                    { accent: "#ec4899", bg: "rgba(236,72,153,0.08)", ring: "rgba(236,72,153,0.2)" },
                  ];
                  const color = colors[relIdx % colors.length];
                  return (
                    <div key={rel.type}>
                      {/* Category label with colored line */}
                      <div className="flex items-center gap-3 mb-3">
                        <div className="h-2 w-2 rounded-full" style={{ backgroundColor: color.accent }} />
                        <p className="text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: color.accent }}>
                          {relationshipLabels[rel.type] ?? rel.type.replace(/_/g, " ")}
                        </p>
                        <div className="h-px flex-1" style={{ backgroundColor: color.ring }} />
                        <span className="text-[10px] text-muted tabular-nums">{rel.songs.length}</span>
                      </div>

                      {/* Song nodes as a horizontal scrollable row on mobile, wrapped grid on desktop */}
                      <div className="flex flex-wrap gap-2">
                        {rel.songs.map((s, i) => (
                          <a
                            key={i}
                            href={s.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group relative flex items-center gap-2.5 rounded-xl px-4 py-3 transition-all hover:scale-[1.02] hover:shadow-lg"
                            style={{
                              backgroundColor: color.bg,
                              border: `1px solid ${color.ring}`,
                            }}
                          >
                            {/* Mini disc icon */}
                            <div
                              className="shrink-0 h-8 w-8 rounded-full flex items-center justify-center"
                              style={{ backgroundColor: color.ring }}
                            >
                              <Disc3 className="h-4 w-4" style={{ color: color.accent }} />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium truncate max-w-[200px] group-hover:text-foreground transition-colors">
                                {s.title}
                              </p>
                              <p className="text-xs text-muted truncate max-w-[200px]">{s.artist}</p>
                            </div>
                            <ExternalLink className="shrink-0 h-3 w-3 text-muted opacity-0 group-hover:opacity-100 transition-opacity ml-1" />
                          </a>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Genius attribution */}
              {track.geniusUrl && (
                <div className="mt-8 pt-6 border-t border-border">
                  <a href={track.geniusUrl} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-accent transition-colors">
                    Data from Genius
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
