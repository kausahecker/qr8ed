"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/app-shell";
import ExternalLinksBar, { buildExternalLinks } from "@/components/external-links";
import { useImageColors } from "@/lib/use-image-color";
import { Disc, Users, Music2 } from "lucide-react";
import { formatFollowers } from "@/lib/audiometa";

type ArtistData = {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  imageLarge: string | null;
  bio: string | null;
  genres: string[];
  spotifyUrl: string | null;
  itunesUrl: string | null;
  deezerUrl: string | null;
  geniusUrl: string | null;
  albums: { id: string; name: string; slug: string; image: string | null; releaseDate: string | null; albumType: string; totalTracks: number }[];
};

type SocialReach = {
  spotifyMonthlyListeners: number | null;
  spotifyFollowers: number | null;
  youtubeFollowers: number | null;
  instagramFollowers: number | null;
  tiktokFollowers: number | null;
  soundcloudFollowers: number | null;
};

export default function ArtistPage() {
  return <Suspense><ArtistContent /></Suspense>;
}

function ArtistContent() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const [artist, setArtist] = useState<ArtistData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [socialReach, setSocialReach] = useState<SocialReach | null>(null);
  const artColors = useImageColors(artist?.image ?? artist?.imageLarge);

  useEffect(() => {
    if (!artist?.id) return;
    fetch("/api/music/enrich", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ artistId: artist.id }),
    })
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.enriched && d.artist) setSocialReach(d.artist); })
      .catch(() => {});
  }, [artist?.id]);

  useEffect(() => {
    const artistName = searchParams.get("name");

    fetch(`/api/music/artist/${slug}`)
      .then(async (r) => {
        if (r.ok) return r.json();
        if (r.status === 404 && artistName) {
          const resolveRes = await fetch(`/api/music/resolve?${new URLSearchParams({ artist: artistName, type: "artist" })}`);
          if (resolveRes.ok) {
            const retryRes = await fetch(`/api/music/artist/${slug}`);
            if (retryRes.ok) return retryRes.json();
          }
        }
        setNotFound(true); setLoading(false); return null;
      })
      .then((d) => {
        if (d) setArtist(d.artist);
        setLoading(false);
      })
      .catch(() => { setNotFound(true); setLoading(false); });
  }, [slug, searchParams]);

  if (loading) return (
    <AppShell>
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-accent" />
      </div>
    </AppShell>
  );

  if (notFound || !artist) return (
    <AppShell>
      <div className="flex flex-col items-center justify-center py-20 text-muted">
        <Disc className="h-16 w-16 mb-4 opacity-30" />
        <p className="text-lg font-medium text-foreground">Artist not found</p>
        <Link href="/discover" className="mt-3 text-sm text-accent hover:underline">Search for music</Link>
      </div>
    </AppShell>
  );

  const externalLinks = buildExternalLinks(artist);

  return (
    <AppShell>
      {artColors && !(artist.imageLarge || artist.image) && (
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
      {/* Hero background */}
      {(artist.imageLarge || artist.image) && (
        <div className="relative -mt-[1px] h-96 sm:h-[32rem] overflow-hidden">
          <img
            src={artist.imageLarge || artist.image!}
            alt=""
            className="absolute inset-0 h-full w-full object-cover object-center blur-sm"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/60 to-background" />
          {artColors && (
            <div
              className="absolute inset-0"
              style={{
                background: [
                  `radial-gradient(ellipse 80% 80% at 30% 100%, rgba(${artColors.primary}, 0.2) 0%, transparent 60%)`,
                  `radial-gradient(ellipse 60% 60% at 70% 100%, rgba(${artColors.secondary}, 0.15) 0%, transparent 50%)`,
                ].join(", "),
              }}
            />
          )}
        </div>
      )}

      <div className={`flex flex-col items-center px-4 sm:px-6 ${artist.imageLarge || artist.image ? "-mt-44 sm:-mt-56 relative z-10" : "pt-10"}`}>
        <div className="w-full max-w-3xl">

          {/* Artist Header */}
          <div className="flex flex-col items-center sm:flex-row sm:items-center gap-5 mb-12">
            {(artist.image || artist.imageLarge) && (
              <div className="shrink-0 h-28 w-28 sm:h-32 sm:w-32 rounded-full overflow-hidden ring-2 ring-white/10 shadow-2xl">
                <img src={artist.image || artist.imageLarge!} alt="" className="h-full w-full object-cover" />
              </div>
            )}
            <div className="text-center sm:text-left">
              <p className="text-[11px] font-semibold text-muted uppercase tracking-[0.2em] mb-1">Artist</p>
              <h1 className="text-4xl sm:text-6xl font-bold tracking-tight drop-shadow-lg">{artist.name}</h1>
              {artist.genres.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-3 justify-center sm:justify-start">
                  {artist.genres.map((g) => (
                    <span key={g} className="rounded-full px-3 py-0.5 text-[11px] font-medium bg-amber-500/8 text-amber-300/80 ring-1 ring-amber-500/15">
                      {g}
                    </span>
                  ))}
                </div>
              )}
              <ExternalLinksBar links={externalLinks} className="mt-4" />
            </div>
          </div>

          {/* Social Reach */}
          {socialReach && Object.values(socialReach).some((v) => v != null) && (
            <div className="mb-12">
              <div className="flex items-center gap-4 mb-5">
                <div className="h-px flex-1 bg-border" />
                <h2 className="text-[11px] font-bold text-muted uppercase tracking-[0.3em] flex items-center gap-2">
                  <Users className="h-3.5 w-3.5" />
                  Reach
                </h2>
                <div className="h-px flex-1 bg-border" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {socialReach.spotifyMonthlyListeners != null && (
                  <div className="rounded-xl bg-surface ring-1 ring-border p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <img src="/icons/spotify.svg" alt="" className="h-4 w-4" />
                      <p className="text-[10px] font-semibold text-muted uppercase tracking-wider">Monthly Listeners</p>
                    </div>
                    <p className="text-xl font-bold tabular-nums">{formatFollowers(socialReach.spotifyMonthlyListeners)}</p>
                  </div>
                )}
                {socialReach.spotifyFollowers != null && (
                  <div className="rounded-xl bg-surface ring-1 ring-border p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <img src="/icons/spotify.svg" alt="" className="h-4 w-4" />
                      <p className="text-[10px] font-semibold text-muted uppercase tracking-wider">Followers</p>
                    </div>
                    <p className="text-xl font-bold tabular-nums">{formatFollowers(socialReach.spotifyFollowers)}</p>
                  </div>
                )}
                {socialReach.youtubeFollowers != null && (
                  <div className="rounded-xl bg-surface ring-1 ring-border p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Music2 className="h-4 w-4 text-red-500" />
                      <p className="text-[10px] font-semibold text-muted uppercase tracking-wider">YouTube</p>
                    </div>
                    <p className="text-xl font-bold tabular-nums">{formatFollowers(socialReach.youtubeFollowers)}</p>
                  </div>
                )}
                {socialReach.instagramFollowers != null && (
                  <div className="rounded-xl bg-surface ring-1 ring-border p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" fill="#E4405F"/></svg>
                      <p className="text-[10px] font-semibold text-muted uppercase tracking-wider">Instagram</p>
                    </div>
                    <p className="text-xl font-bold tabular-nums">{formatFollowers(socialReach.instagramFollowers)}</p>
                  </div>
                )}
                {socialReach.tiktokFollowers != null && (
                  <div className="rounded-xl bg-surface ring-1 ring-border p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none"><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 00-.79-.05A6.34 6.34 0 003.15 15.2a6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.34-6.34V9.14a8.16 8.16 0 004.76 1.52v-3.4a4.85 4.85 0 01-1-.57z" fill="currentColor"/></svg>
                      <p className="text-[10px] font-semibold text-muted uppercase tracking-wider">TikTok</p>
                    </div>
                    <p className="text-xl font-bold tabular-nums">{formatFollowers(socialReach.tiktokFollowers)}</p>
                  </div>
                )}
                {socialReach.soundcloudFollowers != null && (
                  <div className="rounded-xl bg-surface ring-1 ring-border p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none"><path d="M1.175 12.225c-.051 0-.094.046-.101.1l-.233 2.154.233 2.105c.007.058.05.098.101.098.05 0 .09-.04.099-.098l.255-2.105-.255-2.154c-.009-.054-.048-.1-.099-.1zm1.057-1.665c-.062 0-.108.05-.117.108l-.204 3.544.204 3.472c.009.058.055.108.117.108.06 0 .106-.05.117-.108l.228-3.472-.228-3.544c-.011-.058-.057-.108-.117-.108zm1.09-.793c-.069 0-.12.052-.127.117l-.19 4.337.19 4.248c.007.065.058.117.127.117.068 0 .12-.052.129-.117l.213-4.248-.213-4.337c-.009-.065-.061-.117-.129-.117zm1.08-.383c-.076 0-.134.057-.14.126l-.175 4.72.175 4.627c.006.072.064.126.14.126.074 0 .132-.054.14-.126l.198-4.627-.198-4.72c-.008-.069-.066-.126-.14-.126zm1.091.138c-.082 0-.146.063-.155.139l-.16 4.582.16 4.49c.009.078.073.139.155.139.08 0 .144-.061.155-.139l.178-4.49-.178-4.582c-.011-.076-.075-.139-.155-.139zm1.1-.498c-.09 0-.16.067-.168.148l-.146 5.08.146 4.95c.008.082.078.148.168.148.088 0 .158-.066.168-.148l.164-4.95-.164-5.08c-.01-.081-.08-.148-.168-.148zm1.108-.265c-.096 0-.173.075-.182.165l-.131 5.345.131 5.21c.009.09.086.165.182.165.095 0 .172-.075.182-.165l.148-5.21-.148-5.345c-.01-.09-.087-.165-.182-.165zm1.12.063c-.102 0-.187.08-.195.175l-.117 5.282.117 5.157c.008.095.093.175.195.175.1 0 .183-.08.195-.175l.13-5.157-.13-5.282c-.012-.095-.095-.175-.195-.175zm1.128-.568c-.108 0-.197.086-.207.19l-.102 5.85.102 5.705c.01.1.1.19.207.19.106 0 .195-.09.207-.19l.115-5.705-.115-5.85c-.012-.104-.101-.19-.207-.19zm1.722 1.312a1.065 1.065 0 00-.367.065c-.108 0-.198.087-.21.192l-.087 4.473.087 4.358c.012.105.102.192.21.192.106 0 .196-.087.208-.192l.098-4.358-.098-4.473c-.012-.105-.102-.192-.208-.192a1.065 1.065 0 00-.367-.065h.734zm1.055-1.26c-.118 0-.213.093-.224.207l-.073 5.733.073 5.598c.011.112.106.207.224.207.116 0 .211-.095.224-.207l.08-5.598-.08-5.733c-.013-.114-.108-.207-.224-.207zm4.3 2.078c-.347 0-.682.047-1.002.136-.206-2.248-2.098-4.012-4.411-4.012-.549 0-1.078.1-1.566.284-.182.069-.23.138-.232.274v8.69c.002.142.117.258.26.274h6.95c1.38 0 2.5-1.118 2.5-2.498 0-1.382-1.12-2.5-2.5-2.5v.352z" fill="#FF5500"/></svg>
                      <p className="text-[10px] font-semibold text-muted uppercase tracking-wider">SoundCloud</p>
                    </div>
                    <p className="text-xl font-bold tabular-nums">{formatFollowers(socialReach.soundcloudFollowers)}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Albums — Vinyl Collection */}
          {artist.albums.length > 0 && (
            <div>
              <div className="flex items-center gap-4 mb-5">
                <div className="h-px flex-1 bg-border" />
                <h2 className="text-[11px] font-bold text-muted uppercase tracking-[0.3em] flex items-center gap-2">
                  <Disc className="h-3.5 w-3.5" />
                  Albums
                </h2>
                <div className="h-px flex-1 bg-border" />
              </div>
              <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4">
                {artist.albums.map((a) => (
                  <Link key={a.id} href={`/album/${a.slug}`} className="group text-center">
                    {/* Album as vinyl in a sleeve */}
                    <div className="relative mx-auto w-full aspect-square max-w-[160px]">
                      {/* The vinyl disc behind */}
                      <div className="absolute top-1 right-0 h-full w-full rounded-full bg-gradient-to-br from-[#1a1a1d] via-[#111113] to-[#0a0a0a] ring-1 ring-white/5 transition-transform duration-300 group-hover:translate-x-3 group-hover:-translate-y-1"
                        style={{ boxShadow: "inset 0 0 20px rgba(0,0,0,0.5)" }}
                      >
                        <div className="absolute inset-0 rounded-full"
                          style={{ background: "radial-gradient(circle, transparent 20%, rgba(255,255,255,0.02) 21%, transparent 22%, transparent 40%, rgba(255,255,255,0.015) 41%, transparent 42%, transparent 60%, rgba(255,255,255,0.01) 61%, transparent 62%)" }}
                        />
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-muted/30" />
                      </div>
                      {/* The album sleeve */}
                      <div className="relative h-full w-full overflow-hidden rounded-lg ring-1 ring-border shadow-lg bg-surface">
                        {a.image ? (
                          <img src={a.image} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-muted">
                            <Disc className="h-10 w-10 opacity-40" />
                          </div>
                        )}
                      </div>
                    </div>
                    <p className="mt-3 truncate text-sm font-semibold group-hover:text-accent transition-colors">{a.name}</p>
                    <p className="truncate text-xs text-muted">
                      {a.releaseDate?.slice(0, 4)}{a.albumType !== "album" && ` · ${a.albumType}`}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
