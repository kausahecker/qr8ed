"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Disc, Music, Play, Pause, ArrowLeft, ListMusic } from "lucide-react";
import { toast } from "sonner";
import SaveButton from "@/components/save-button";
import RatingButton from "@/components/rating-button";
import ReportButton from "@/components/report-button";
import AppShell from "@/components/app-shell";
import ExternalLinksBar, { buildExternalLinks } from "@/components/external-links";
import { useImageColors } from "@/lib/use-image-color";
import { useYouTubePlayer, type QueueItem } from "@/lib/youtube-player-context";
import { pauseExternalPlayer } from "@/lib/pause-external";

type ReleaseData = {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  releaseDate: string | null;
  totalTracks: number;
  releaseType: string;
  spotifyUrl: string | null;
  itunesUrl: string | null;
  deezerUrl: string | null;
  artist: { id: string; name: string; slug: string; image: string | null };
  tracks: {
    id: string; name: string; slug: string; image: string | null; durationMs: number; snippetUrl: string | null;
    artist: { name: string; slug: string };
    trackArtists: { role: string; artist: { name: string; slug: string } }[];
  }[];
};

export default function ReleasePage() {
  return <Suspense><ReleaseContent /></Suspense>;
}

function ReleaseSleeve({ image, spinning, onPlay }: { image: string | null; spinning?: boolean; onPlay?: () => void }) {
  return (
    <div className="relative mx-auto sm:mx-0 w-56 h-56 sm:w-64 sm:h-64 mr-16 sm:mr-20">
      {/* Vinyl disc — sits behind the sleeve, pokes out right */}
      <div
        className={`absolute top-0 left-8 h-56 w-56 sm:h-64 sm:w-64 rounded-full shadow-2xl transition-all duration-500 ease-out group-hover/sleeve:left-28 sm:group-hover/sleeve:left-32 group-active/sleeve:left-28 sm:group-active/sleeve:left-32 ${spinning ? "animate-[spin_4s_linear_infinite]" : ""}`}
        style={{
          background: `
            radial-gradient(circle at center, transparent 28%, #1a1a1d 28.5%, transparent 29%, transparent 31%, #1a1a1d 31.5%, transparent 32%,
            transparent 36%, #1a1a1d 36.5%, transparent 37%, transparent 42%, #1a1a1d 42.5%, transparent 43%,
            transparent 48%, #1a1a1d 48.5%, transparent 49%, transparent 55%, #1a1a1d 55.5%, transparent 56%,
            transparent 62%, #1a1a1d 62.5%, transparent 63%, transparent 70%, #1a1a1d 70.5%, transparent 71%,
            transparent 78%, #1a1a1d 78.5%, transparent 79%, transparent 86%, #1a1a1d 86.5%, transparent 87%,
            transparent 93%, #1a1a1d 93.5%, transparent 94%),
            radial-gradient(circle at center, #111113 27%, #0d0d0f 100%)
          `,
        }}
      >
        {/* Center label */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="h-[38%] w-[38%] rounded-full overflow-hidden ring-2 ring-white/10 shadow-inner">
            {image ? (
              <img src={image} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-surface">
                <Music className="h-8 w-8 text-muted" />
              </div>
            )}
          </div>
        </div>
        {/* Spindle hole */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-background ring-1 ring-white/20" />
      </div>

      {/* Release sleeve — square cover art on top */}
      <div className="group/art relative h-56 w-56 sm:h-64 sm:w-64 rounded-lg overflow-hidden ring-1 ring-border shadow-xl z-10">
        {image ? (
          <img src={image} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-surface">
            <Music className="h-12 w-12 text-muted" />
          </div>
        )}
        {onPlay && (
          <button
            onClick={onPlay}
            className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover/art:opacity-100 group-active/art:opacity-100 transition-opacity cursor-pointer"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500 shadow-xl shadow-red-500/30">
              <Play className="h-6 w-6 ml-0.5 text-white" fill="white" />
            </div>
          </button>
        )}
      </div>
    </div>
  );
}

function ReleaseContent() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [release, setRelease] = useState<ReleaseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [playingTrack, setPlayingTrack] = useState<string | null>(null);
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [validSnippets, setValidSnippets] = useState<Set<string>>(new Set());
  const artColors = useImageColors(release?.image);
  const yt = useYouTubePlayer();
  const [ytVideoIds, setYtVideoIds] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    const releaseName = searchParams.get("release") || searchParams.get("album");
    const artistName = searchParams.get("artist");

    fetch(`/api/music/release/${slug}`)
      .then(async (r) => {
        if (r.ok) return r.json();
        if (r.status === 404 && releaseName && artistName) {
          const resolveRes = await fetch(`/api/music/resolve?${new URLSearchParams({ release: releaseName, artist: artistName, type: "release" })}`);
          if (resolveRes.ok) {
            const retryRes = await fetch(`/api/music/release/${slug}`);
            if (retryRes.ok) return retryRes.json();
          }
        }
        setNotFound(true); setLoading(false); return null;
      })
      .then((d) => {
        if (d) setRelease(d.release);
        setLoading(false);
      })
      .catch(() => { setNotFound(true); setLoading(false); });
  }, [slug, searchParams]);

  useEffect(() => {
    if (!release) return;
    release.tracks.forEach((t) => {
      fetch(`/api/music/youtube?trackId=${t.id}&track=${encodeURIComponent(t.name)}&artist=${encodeURIComponent(release.artist.name)}`)
        .then((r) => r.ok ? r.json() : null)
        .then((d) => {
          if (d?.videoId) setYtVideoIds((prev) => new Map(prev).set(t.id, d.videoId));
        })
        .catch(() => {});
    });
  }, [release]);

  const playTrackYt = (trackData: ReleaseData["tracks"][0]) => {
    const videoId = ytVideoIds.get(trackData.id);
    if (!videoId) {
      toast("Song currently unavailable");
      return;
    }
    if (!release) return;
    audio?.pause();
    setPlayingTrack(null);
    pauseExternalPlayer();
    yt.play(videoId, {
      name: trackData.name,
      artistName: trackData.artist.name,
      releaseName: release.name,
      image: trackData.image ?? release.image ?? null,
      slug: trackData.slug,
    });
  };

  const playAllYt = (startIndex = 0) => {
    if (!release) return;
    const items = release.tracks
      .map((t) => {
        const videoId = ytVideoIds.get(t.id);
        if (!videoId) return null;
        return {
          videoId,
          track: {
            name: t.name,
            artistName: t.artist.name,
            releaseName: release.name as string | null,
            image: t.image ?? release.image ?? null,
            slug: t.slug,
          },
        };
      })
      .filter((x): x is QueueItem => x !== null);
    if (items.length === 0) {
      toast("Songs currently unavailable");
      return;
    }
    audio?.pause();
    setPlayingTrack(null);
    pauseExternalPlayer();
    const adjustedIndex = Math.min(startIndex, items.length - 1);
    yt.playQueue(items, adjustedIndex);
  };

  useEffect(() => {
    if (!release) return;
    const tracks = release.tracks.filter((t) => t.snippetUrl);
    if (tracks.length === 0) return;
    const valid = new Set<string>();
    let done = 0;
    tracks.forEach((t) => {
      const a = new Audio();
      a.src = t.snippetUrl!;
      const cleanup = () => { done++; if (done >= tracks.length) setValidSnippets(new Set(valid)); };
      a.addEventListener("canplaythrough", () => { valid.add(t.id); cleanup(); }, { once: true });
      a.addEventListener("error", cleanup, { once: true });
      a.load();
    });
  }, [release]);

  useEffect(() => {
    return () => { audio?.pause(); };
  }, [audio]);

  const playSnippet = (trackId: string, url: string) => {
    audio?.pause();
    if (playingTrack === trackId) {
      setPlayingTrack(null);
      if (yt.active) yt.resume();
      return;
    }
    if (yt.playing) yt.pause();
    pauseExternalPlayer();
    const a = new Audio(url);
    a.addEventListener("ended", () => { setPlayingTrack(null); setProgress(0); if (yt.active) yt.resume(); });
    a.addEventListener("timeupdate", () => {
      if (a.duration) setProgress(a.currentTime / a.duration);
    });
    a.play();
    setAudio(a);
    setPlayingTrack(trackId);
    setProgress(0);
  };

  if (loading) return (
    <AppShell>
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-accent" />
      </div>
    </AppShell>
  );

  if (notFound || !release) return (
    <AppShell>
      <div className="flex flex-col items-center justify-center py-20 text-muted">
        <Disc className="h-16 w-16 mb-4 opacity-30" />
        <p className="text-lg font-medium text-foreground">Release not found</p>
        <Link href="/discover" className="mt-2 text-sm text-accent hover:underline">Search for music</Link>
      </div>
    </AppShell>
  );

  const externalLinks = buildExternalLinks(release);

  const typeLabel = release.releaseType === "single" ? "SINGLE" : release.releaseType === "compilation" ? "COMPILATION" : "RELEASE";
  const trackCount = release.tracks.length || release.totalTracks;
  const midpoint = Math.ceil(release.tracks.length / 2);
  const showSides = release.tracks.length > 6;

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
          <button onClick={() => router.back()} className="mb-6 flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground active:text-foreground transition-colors press">
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          {/* Header: Vinyl + Info */}
          <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start mb-12 group/sleeve">
            <ReleaseSleeve image={release.image} spinning={!!playingTrack || (yt.active && yt.playing && release.tracks.some((t) => yt.track?.slug === t.slug))} onPlay={() => playAllYt(0)} />

            <div className="flex-1 text-center sm:text-left sm:pt-4 transition-all duration-500 ease-out sm:group-hover/sleeve:pl-12 sm:group-active/sleeve:pl-12">
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-2">{release.name}</h1>

              <p className="text-lg text-muted-foreground">
                <Link href={`/artist/${release.artist.slug}`} className="hover:text-accent active:text-accent transition-colors">
                  {release.artist.name}
                </Link>
              </p>

              {/* Catalog info */}
              <div className="mt-3 flex items-center gap-3 text-xs text-muted justify-center sm:justify-start">
                {release.releaseDate && (
                  <span className="font-mono">{release.releaseDate.slice(0, 4)}</span>
                )}
                <span className="h-3 w-px bg-border" />
                <span>{trackCount} track{trackCount !== 1 && "s"}</span>
              </div>

              {/* Play / Queue / Save */}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {ytVideoIds.size > 0 ? (
                  <>
                    <button
                      onClick={() => playAllYt(0)}
                      className="inline-flex items-center gap-2 rounded-full bg-red-500 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-red-500/20 transition-all hover:shadow-red-500/30 hover:scale-[1.02] active:scale-[0.98] press"
                    >
                      <Play className="h-4 w-4" fill="white" />
                      Play
                    </button>
                    <button
                      onClick={() => {
                        const items = release.tracks
                          .map((t) => {
                            const videoId = ytVideoIds.get(t.id);
                            if (!videoId) return null;
                            return {
                              videoId,
                              track: {
                                name: t.name,
                                artistName: t.artist.name,
                                releaseName: release.name as string | null,
                                image: (t.image ?? release.image ?? null) as string | null,
                                slug: t.slug,
                              },
                            };
                          })
                          .filter((x): x is QueueItem => x !== null);
                        if (items.length === 0) { toast("Songs currently unavailable"); return; }
                        items.forEach((item) => yt.addToQueue(item));
                        toast(`Added ${items.length} track${items.length !== 1 ? "s" : ""} to queue`);
                      }}
                      className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] ring-1 ring-white/10 px-5 py-2.5 text-xs font-medium text-muted-foreground transition-all hover:bg-white/[0.1] hover:text-foreground hover:scale-[1.02] active:bg-white/[0.1] active:text-foreground active:scale-[0.98] press"
                    >
                      <ListMusic className="h-4 w-4" />
                      Queue
                    </button>
                  </>
                ) : null}
                <SaveButton
                  type="release"
                  entityId={release.id}
                  name={release.name}
                  artist={release.artist.name}
                  image={release.image ?? undefined}
                  slug={release.slug}
                />
                <RatingButton entityType="release" entityId={release.id} />
              </div>
              <ExternalLinksBar links={externalLinks} className="mt-3" />
              <div className="mt-4">
                <ReportButton
                  entityType="release"
                  entityId={release.id}
                  entityName={release.name}
                  fields={[
                    { value: "name", label: "Name" },
                    { value: "artist", label: "Artist" },
                    { value: "image", label: "Image" },
                    { value: "releaseDate", label: "Release date" },
                    { value: "tracks", label: "Tracks" },
                    { value: "releaseType", label: "Type" },
                  ]}
                />
              </div>
            </div>
          </div>

          {/* Tracklist */}
          {release.tracks.length > 0 && (
            <div className="rounded-2xl bg-surface ring-1 ring-border overflow-hidden">
              <div className="flex items-center gap-2 px-5 py-3 border-b border-border">
                <Disc className="h-4 w-4 text-muted" />
                <span className="text-xs font-semibold uppercase tracking-widest text-muted">Tracklist</span>
              </div>

              {showSides && (
                <div className="px-5 pt-3 pb-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-accent/70">Side A</span>
                </div>
              )}

              {(showSides ? release.tracks.slice(0, midpoint) : release.tracks).map((t, i) => {
                const vid = ytVideoIds.get(t.id);
                const ytIsThis = yt.active && yt.track?.slug === t.slug;
                return (
                  <TrackRow
                    key={t.id}
                    track={t}
                    index={i + 1}
                    releaseImage={release.image}
                    releaseArtist={release.artist}
                    playing={playingTrack === t.id}
                    progress={playingTrack === t.id ? progress : 0}
                    hasValidSnippet={validSnippets.has(t.id)}
                    onPlay={() => t.snippetUrl && playSnippet(t.id, t.snippetUrl)}
                    ytVideoId={vid}
                    ytPlaying={ytIsThis ? yt.playing : false}
                    ytIsThisTrack={ytIsThis}
                    onPlayYt={() => {
                      if (ytIsThis) { yt.playing ? yt.pause() : yt.resume(); }
                      else if (!vid) { toast("Song currently unavailable"); }
                      else { playAllYt(i); }
                    }}
                    onAddToQueue={vid ? () => {
                      yt.addToQueue({ videoId: vid, track: { name: t.name, artistName: t.artist.name, releaseName: release.name, image: t.image ?? release.image ?? null, slug: t.slug } });
                      toast("Added to queue");
                    } : undefined}
                  />
                );
              })}

              {showSides && (
                <>
                  <div className="mx-5 border-t border-dashed border-border" />
                  <div className="px-5 pt-3 pb-1">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-accent/70">Side B</span>
                  </div>
                  {release.tracks.slice(midpoint).map((t, i) => {
                    const vid = ytVideoIds.get(t.id);
                    const ytIsThis = yt.active && yt.track?.slug === t.slug;
                    const globalIdx = midpoint + i;
                    return (
                      <TrackRow
                        key={t.id}
                        track={t}
                        index={globalIdx + 1}
                        releaseImage={release.image}
                        releaseArtist={release.artist}
                        playing={playingTrack === t.id}
                        progress={playingTrack === t.id ? progress : 0}
                        hasValidSnippet={validSnippets.has(t.id)}
                        onPlay={() => t.snippetUrl && playSnippet(t.id, t.snippetUrl)}
                        ytVideoId={vid}
                        ytPlaying={ytIsThis ? yt.playing : false}
                        ytIsThisTrack={ytIsThis}
                        onPlayYt={() => {
                          if (ytIsThis) { yt.playing ? yt.pause() : yt.resume(); }
                          else if (!vid) { toast("Song currently unavailable"); }
                          else { playAllYt(globalIdx); }
                        }}
                        onAddToQueue={vid ? () => {
                          yt.addToQueue({ videoId: vid, track: { name: t.name, artistName: t.artist.name, releaseName: release.name, image: t.image ?? release.image ?? null, slug: t.slug } });
                          toast("Added to queue");
                        } : undefined}
                      />
                    );
                  })}
                </>
              )}

              <div className="px-5 py-3 border-t border-border">
                <p className="text-[10px] text-muted tracking-wide uppercase">
                  {release.artist.name} &middot; {release.name}
                  {release.releaseDate && <> &middot; {release.releaseDate.slice(0, 4)}</>}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function TrackRow({ track, index, releaseImage, releaseArtist, playing, progress, hasValidSnippet, onPlay, ytVideoId, ytPlaying, ytIsThisTrack, onPlayYt, onAddToQueue }: {
  track: {
    id: string; name: string; slug: string; image: string | null; durationMs: number; snippetUrl: string | null;
    artist: { name: string; slug: string };
    trackArtists: { role: string; artist: { name: string; slug: string } }[];
  };
  index: number;
  releaseImage: string | null;
  releaseArtist: { name: string; slug: string };
  playing: boolean;
  progress: number;
  hasValidSnippet: boolean;
  onPlay: () => void;
  ytVideoId?: string;
  ytPlaying?: boolean;
  ytIsThisTrack?: boolean;
  onPlayYt?: () => void;
  onAddToQueue?: () => void;
}) {
  const image = releaseImage;
  const featured = track.trackArtists.filter((ta) => ta.role === "featured").map((ta) => ta.artist);
  const primaryArtists = track.trackArtists.filter((ta) => ta.role === "primary").map((ta) => ta.artist);
  const displayPrimary = primaryArtists.length > 0 ? primaryArtists : [track.artist ?? releaseArtist];
  const isActive = ytIsThisTrack || playing;
  const circumference = 2 * Math.PI * 16;
  const strokeOffset = circumference - progress * circumference;

  return (
    <div className="flex items-center gap-3 px-5 py-2.5 transition-colors hover:bg-white/[0.03] active:bg-white/[0.03] group press">
      <span className="w-5 text-right text-xs font-mono text-muted shrink-0">{String(index).padStart(2, "0")}</span>

      {/* Release art thumbnail with play overlay */}
      <div className="relative h-10 w-10 rounded overflow-hidden ring-1 ring-border shrink-0">
        {image ? (
          <img src={image} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-surface">
            <Music className="h-4 w-4 text-muted/30" />
          </div>
        )}

        <button
            onClick={() => {
              if (onPlayYt) onPlayYt();
              else onPlay();
            }}
            className={`absolute inset-0 flex items-center justify-center transition-all ${
              isActive ? "bg-black/40" : "opacity-0 group-hover:opacity-100 group-hover:bg-black/40 group-active:opacity-100 group-active:bg-black/40"
            }`}
          >
            <div className="relative flex items-center justify-center">
              {playing && !ytIsThisTrack && (
                <svg className="absolute h-9 w-9 -rotate-90" viewBox="0 0 36 36">
                  <circle cx="18" cy="18" r="16" fill="none" stroke="white" strokeOpacity="0.2" strokeWidth="2" />
                  <circle
                    cx="18" cy="18" r="16" fill="none"
                    stroke="white" strokeWidth="2"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeOffset}
                    className="transition-[stroke-dashoffset] duration-200"
                  />
                </svg>
              )}
              <div className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                isActive ? (ytIsThisTrack ? "bg-red-500" : "bg-accent") : "bg-foreground/90"
              }`}>
                {(ytIsThisTrack && ytPlaying) || playing ? (
                  <Pause className="h-3 w-3 text-white" fill="currentColor" />
                ) : (
                  <Play className="h-3 w-3 ml-0.5 text-white" fill="currentColor" />
                )}
              </div>
            </div>
          </button>
      </div>

      {/* Track info */}
      <div className="min-w-0 flex-1">
        <Link href={`/track/${track.slug}`} className="text-sm font-medium hover:text-accent active:text-accent transition-colors truncate block">
          {track.name}
        </Link>
        <p className="text-[11px] text-muted truncate leading-tight mt-0.5">
          {displayPrimary.map((a, i) => (
            <span key={a.slug}>
              {i > 0 && ", "}
              <Link href={`/artist/${a.slug}`} className="hover:text-accent active:text-accent transition-colors">{a.name}</Link>
            </span>
          ))}
          {featured.length > 0 && (
            <>
              <span className="text-muted/60"> feat. </span>
              {featured.map((a, i) => (
                <span key={a.slug}>
                  {i > 0 && ", "}
                  <Link href={`/artist/${a.slug}`} className="hover:text-accent active:text-accent transition-colors">{a.name}</Link>
                </span>
              ))}
            </>
          )}
        </p>
      </div>

      {onAddToQueue && (
        <button
          onClick={(e) => { e.stopPropagation(); onAddToQueue(); }}
          className="sm:opacity-0 sm:group-hover:opacity-100 text-muted-foreground hover:text-accent active:text-accent transition-all shrink-0 p-1 rounded hover:bg-accent/10 active:bg-accent/10 press"
          title="Add to queue"
        >
          <ListMusic className="h-3.5 w-3.5" />
        </button>
      )}
      {track.durationMs > 0 && (
        <span className="text-xs font-mono text-muted shrink-0">
          {Math.floor(track.durationMs / 60000)}:{String(Math.floor((track.durationMs % 60000) / 1000)).padStart(2, "0")}
        </span>
      )}
    </div>
  );
}
