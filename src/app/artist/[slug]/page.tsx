"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/app-shell";
import ExternalLinksBar, { buildExternalLinks } from "@/components/external-links";
import { useImageColors } from "@/lib/use-image-color";
import { Disc, ArrowLeft } from "lucide-react";
import SaveButton from "@/components/save-button";
import RatingButton from "@/components/rating-button";
import ReportButton from "@/components/report-button";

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
  releases: { id: string; name: string; slug: string; image: string | null; releaseDate: string | null; releaseType: string; totalTracks: number }[];
};

export default function ArtistPage() {
  return <Suspense><ArtistContent /></Suspense>;
}

function ArtistContent() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [artist, setArtist] = useState<ArtistData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const artColors = useImageColors(artist?.image ?? artist?.imageLarge);

  useEffect(() => {
    const artistName = searchParams.get("name");
    const spotifyId = searchParams.get("spotifyId");
    const apiUrl = spotifyId ? `/api/music/artist/${slug}?spotifyId=${spotifyId}` : `/api/music/artist/${slug}`;

    fetch(apiUrl)
      .then(async (r) => {
        if (r.ok) return r.json();
        if (r.status === 404 && artistName) {
          const resolveParams: Record<string, string> = { artist: artistName, type: "artist" };
          if (spotifyId) resolveParams.spotifyId = spotifyId;
          const resolveRes = await fetch(`/api/music/resolve?${new URLSearchParams(resolveParams)}`);
          if (resolveRes.ok) {
            const retryRes = await fetch(apiUrl);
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
          <button onClick={() => router.back()} className="mb-6 flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>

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
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <SaveButton
                  type="artist"
                  entityId={artist.id}
                  name={artist.name}
                  image={artist.image ?? undefined}
                  slug={artist.slug}
                />
                <RatingButton entityType="artist" entityId={artist.id} />
              </div>
              <ExternalLinksBar links={externalLinks} className="mt-3" />
              <div className="mt-4">
                <ReportButton
                  entityType="artist"
                  entityId={artist.id}
                  entityName={artist.name}
                  fields={[
                    { value: "name", label: "Name" },
                    { value: "image", label: "Image" },
                    { value: "bio", label: "Bio" },
                    { value: "genres", label: "Genres" },
                    { value: "releases", label: "Releases" },
                  ]}
                />
              </div>
            </div>
          </div>

          {/* Releases — Vinyl Collection */}
          {artist.releases.length > 0 && (
            <div>
              <div className="flex items-center gap-4 mb-5">
                <div className="h-px flex-1 bg-border" />
                <h2 className="text-[11px] font-bold text-muted uppercase tracking-[0.3em] flex items-center gap-2">
                  <Disc className="h-3.5 w-3.5" />
                  Releases
                </h2>
                <div className="h-px flex-1 bg-border" />
              </div>
              <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4">
                {artist.releases.map((a) => (
                  <Link key={a.id} href={`/release/${a.slug}`} className="group text-center">
                    {/* Release as vinyl in a sleeve */}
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
                      {/* The release sleeve */}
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
                      {a.releaseDate?.slice(0, 4)}{a.releaseType !== "album" && ` · ${a.releaseType}`}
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
