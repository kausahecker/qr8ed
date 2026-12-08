export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 200);
}

export function makeTrackSlug(track: string, artist: string): string {
  return slugify(`${artist}-${track}`);
}

export function makeAlbumSlug(album: string, artist: string): string {
  return slugify(`${artist}-${album}`);
}

export function makeArtistSlug(artist: string): string {
  return slugify(artist);
}

// --- iTunes ---

export async function searchItunes(
  track: string,
  artist: string
): Promise<{
  artworkUrl: string | null;
  trackViewUrl: string | null;
  collectionId: number | null;
  collectionViewUrl: string | null;
  artistId: number | null;
  artistViewUrl: string | null;
}> {
  try {
    const cleanTrack = track.replace(/\s*\(.*?\)\s*/g, "").trim();
    const query = `${cleanTrack} ${artist}`;
    const params = new URLSearchParams({
      term: query,
      media: "music",
      entity: "song",
      limit: "1",
    });
    const res = await fetch(`https://itunes.apple.com/search?${params}`);
    if (!res.ok) return { artworkUrl: null, trackViewUrl: null, collectionId: null, collectionViewUrl: null, artistId: null, artistViewUrl: null };

    const data = (await res.json()) as {
      results: {
        artworkUrl100?: string;
        trackViewUrl?: string;
        collectionId?: number;
        collectionViewUrl?: string;
        artistId?: number;
        artistViewUrl?: string;
      }[];
    };
    const r = data.results?.[0];
    if (!r) return { artworkUrl: null, trackViewUrl: null, collectionId: null, collectionViewUrl: null, artistId: null, artistViewUrl: null };

    return {
      artworkUrl: r.artworkUrl100?.replace("100x100", "600x600") ?? null,
      trackViewUrl: r.trackViewUrl ?? null,
      collectionId: r.collectionId ?? null,
      collectionViewUrl: r.collectionViewUrl ?? null,
      artistId: r.artistId ?? null,
      artistViewUrl: r.artistViewUrl ?? null,
    };
  } catch {
    return { artworkUrl: null, trackViewUrl: null, collectionId: null, collectionViewUrl: null, artistId: null, artistViewUrl: null };
  }
}

// --- MusicBrainz + Cover Art Archive (fallback for album art) ---

export async function searchMusicBrainz(
  track: string,
  artist: string
): Promise<{ mbid: string | null; releaseGroupMbid: string | null; artistMbid: string | null }> {
  try {
    const query = encodeURIComponent(`recording:"${track}" AND artist:"${artist}"`);
    const res = await fetch(
      `https://musicbrainz.org/ws/2/recording?query=${query}&limit=1&fmt=json`,
      { headers: { "User-Agent": "qr8ed/1.0 (https://qr8ed.vercel.app)" } }
    );
    if (!res.ok) return { mbid: null, releaseGroupMbid: null, artistMbid: null };

    const data = (await res.json()) as {
      recordings?: {
        id: string;
        releases?: { "release-group"?: { id: string } }[];
        "artist-credit"?: { artist: { id: string } }[];
      }[];
    };
    const rec = data.recordings?.[0];
    if (!rec) return { mbid: null, releaseGroupMbid: null, artistMbid: null };

    return {
      mbid: rec.id,
      releaseGroupMbid: rec.releases?.[0]?.["release-group"]?.id ?? null,
      artistMbid: rec["artist-credit"]?.[0]?.artist?.id ?? null,
    };
  } catch {
    return { mbid: null, releaseGroupMbid: null, artistMbid: null };
  }
}

export async function getCoverArt(releaseGroupMbid: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://coverartarchive.org/release-group/${releaseGroupMbid}`,
      { redirect: "follow" }
    );
    if (!res.ok) return null;

    const data = (await res.json()) as {
      images?: { front: boolean; thumbnails?: { "500"?: string; large?: string } }[];
    };
    const front = data.images?.find((i) => i.front);
    return front?.thumbnails?.["500"] ?? front?.thumbnails?.large ?? null;
  } catch {
    return null;
  }
}

// --- Deezer (previews + search) ---

export async function searchDeezer(
  track: string,
  artist: string
): Promise<{
  id: number | null;
  previewUrl: string | null;
  artistId: number | null;
  albumId: number | null;
  albumCover: string | null;
  link: string | null;
  artistLink: string | null;
  albumLink: string | null;
}> {
  try {
    const query = encodeURIComponent(`${track} ${artist}`);
    const res = await fetch(`https://api.deezer.com/search?q=${query}&limit=1`);
    if (!res.ok)
      return { id: null, previewUrl: null, artistId: null, albumId: null, albumCover: null, link: null, artistLink: null, albumLink: null };

    const data = (await res.json()) as {
      data?: {
        id: number;
        preview: string;
        link: string;
        artist: { id: number; link: string };
        album: { id: number; cover_medium: string; link?: string };
      }[];
    };
    const r = data.data?.[0];
    if (!r)
      return { id: null, previewUrl: null, artistId: null, albumId: null, albumCover: null, link: null, artistLink: null, albumLink: null };

    return {
      id: r.id,
      previewUrl: r.preview || null,
      artistId: r.artist?.id ?? null,
      albumId: r.album?.id ?? null,
      albumCover: r.album?.cover_medium ?? null,
      link: r.link ?? null,
      artistLink: r.artist?.link ?? null,
      albumLink: r.album?.link ?? null,
    };
  } catch {
    return { id: null, previewUrl: null, artistId: null, albumId: null, albumCover: null, link: null, artistLink: null, albumLink: null };
  }
}

export async function getDeezerArtist(deezerId: number): Promise<{
  name: string;
  image: string | null;
  link: string | null;
  nbFan: number;
} | null> {
  try {
    const res = await fetch(`https://api.deezer.com/artist/${deezerId}`);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      name: string;
      picture_medium?: string;
      link?: string;
      nb_fan?: number;
    };
    return {
      name: data.name,
      image: data.picture_medium ?? null,
      link: data.link ?? null,
      nbFan: data.nb_fan ?? 0,
    };
  } catch {
    return null;
  }
}

export async function getDeezerAlbum(deezerId: number): Promise<{
  title: string;
  cover: string | null;
  link: string | null;
  releaseDate: string | null;
  nbTracks: number;
  tracks: { id: number; title: string; preview: string; duration: number }[];
} | null> {
  try {
    const res = await fetch(`https://api.deezer.com/album/${deezerId}`);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      title: string;
      cover_medium?: string;
      link?: string;
      release_date?: string;
      nb_tracks?: number;
      tracks?: {
        data: { id: number; title: string; preview: string; duration: number }[];
      };
    };
    return {
      title: data.title,
      cover: data.cover_medium ?? null,
      link: data.link ?? null,
      releaseDate: data.release_date ?? null,
      nbTracks: data.nb_tracks ?? 0,
      tracks:
        data.tracks?.data?.map((t) => ({
          id: t.id,
          title: t.title,
          preview: t.preview,
          duration: t.duration,
        })) ?? [],
    };
  } catch {
    return null;
  }
}

// --- Unified enrichment: resolve a track name + artist into full metadata ---

export async function enrichTrack(
  trackName: string,
  artistName: string
): Promise<{
  image: string | null;
  previewUrl: string | null;
  spotifyUrl: string | null;
  itunesUrl: string | null;
  deezerUrl: string | null;
  deezerIdExt: string | null;
  itunesId: string | null;
  mbid: string | null;
  artistMbid: string | null;
  deezerArtistId: string | null;
  deezerAlbumId: string | null;
  itunesArtistId: string | null;
  itunesAlbumId: string | null;
  itunesArtistUrl: string | null;
  itunesAlbumUrl: string | null;
  deezerArtistUrl: string | null;
  deezerAlbumUrl: string | null;
}> {
  const [itunes, deezer, mb] = await Promise.all([
    searchItunes(trackName, artistName),
    searchDeezer(trackName, artistName),
    searchMusicBrainz(trackName, artistName),
  ]);

  let image = itunes.artworkUrl ?? deezer.albumCover ?? null;

  if (!image && mb.releaseGroupMbid) {
    image = await getCoverArt(mb.releaseGroupMbid);
  }

  return {
    image,
    previewUrl: deezer.previewUrl,
    spotifyUrl: null,
    itunesUrl: itunes.trackViewUrl,
    deezerUrl: deezer.link,
    deezerIdExt: deezer.id?.toString() ?? null,
    itunesId: itunes.collectionId?.toString() ?? null,
    mbid: mb.mbid,
    artistMbid: mb.artistMbid,
    deezerArtistId: deezer.artistId?.toString() ?? null,
    deezerAlbumId: deezer.albumId?.toString() ?? null,
    itunesArtistId: itunes.artistId?.toString() ?? null,
    itunesAlbumId: itunes.collectionId?.toString() ?? null,
    itunesArtistUrl: itunes.artistViewUrl,
    itunesAlbumUrl: itunes.collectionViewUrl,
    deezerArtistUrl: deezer.artistLink,
    deezerAlbumUrl: deezer.albumLink,
  };
}
