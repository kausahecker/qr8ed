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

// --- MusicBrainz release artist credits (featured artists) ---

export async function getMusicBrainzReleaseCredits(
  albumName: string,
  artistName: string,
  releaseMbid?: string | null
): Promise<{ title: string; artists: { name: string; joinphrase: string }[] }[]> {
  try {
    let releaseId = releaseMbid;
    if (!releaseId) {
      const query = encodeURIComponent(`release:"${albumName}" AND artist:"${artistName}"`);
      const searchRes = await fetch(
        `https://musicbrainz.org/ws/2/release?query=${query}&limit=3&fmt=json`,
        { headers: { "User-Agent": "qr8ed/1.0 (https://qr8ed.vercel.app)" } }
      );
      if (!searchRes.ok) return [];
      const searchData = (await searchRes.json()) as {
        releases?: { id: string; title: string; "artist-credit"?: { name: string }[] }[];
      };
      const match = searchData.releases?.find(
        (r) => r.title.toLowerCase() === albumName.toLowerCase()
      ) ?? searchData.releases?.[0];
      if (!match) return [];
      releaseId = match.id;
    }

    const res = await fetch(
      `https://musicbrainz.org/ws/2/release/${releaseId}?inc=recordings+artist-credits&fmt=json`,
      { headers: { "User-Agent": "qr8ed/1.0 (https://qr8ed.vercel.app)" } }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      media?: { tracks: { title: string; "artist-credit"?: { name: string; joinphrase?: string; artist: { id: string } }[] }[] }[];
    };

    const tracks: { title: string; artists: { name: string; joinphrase: string }[] }[] = [];
    for (const medium of data.media ?? []) {
      for (const t of medium.tracks) {
        if (t["artist-credit"] && t["artist-credit"].length > 1) {
          tracks.push({
            title: t.title,
            artists: t["artist-credit"].map((ac) => ({
              name: ac.name,
              joinphrase: ac.joinphrase ?? "",
            })),
          });
        }
      }
    }
    return tracks;
  } catch {
    return [];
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
  imageXl: string | null;
  link: string | null;
  nbFan: number;
} | null> {
  try {
    const res = await fetch(`https://api.deezer.com/artist/${deezerId}`);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      name: string;
      picture_medium?: string;
      picture_xl?: string;
      link?: string;
      nb_fan?: number;
    };
    return {
      name: data.name,
      image: data.picture_medium ?? null,
      imageXl: data.picture_xl ?? null,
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
  tracks: { id: number; title: string; preview: string; duration: number; artists: { name: string; id: number }[] }[];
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
      artist?: { id: number; name: string };
      tracks?: {
        data: { id: number; title: string; preview: string; duration: number; artist?: { id: number; name: string }; contributors?: { id: number; name: string }[] }[];
      };
    };
    const albumArtist = data.artist ? { name: data.artist.name, id: data.artist.id } : null;
    return {
      title: data.title,
      cover: data.cover_medium ?? null,
      link: data.link ?? null,
      releaseDate: data.release_date ?? null,
      nbTracks: data.nb_tracks ?? 0,
      tracks:
        data.tracks?.data?.map((t) => {
          const artists = t.contributors && t.contributors.length > 0
            ? t.contributors.map((c) => ({ name: c.name, id: c.id }))
            : t.artist
              ? [{ name: t.artist.name, id: t.artist.id }]
              : albumArtist
                ? [albumArtist]
                : [];
          return {
            id: t.id,
            title: t.title,
            preview: t.preview,
            duration: t.duration,
            artists,
          };
        }) ?? [],
    };
  } catch {
    return null;
  }
}

export async function getDeezerArtistTopTracks(deezerId: number): Promise<
  { id: number; title: string; preview: string; duration: number; album: { id: number; title: string; cover: string | null } }[]
> {
  try {
    const res = await fetch(`https://api.deezer.com/artist/${deezerId}/top?limit=20`);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      data?: { id: number; title: string; preview: string; duration: number; album: { id: number; title: string; cover_medium?: string } }[];
    };
    return (data.data ?? []).map((t) => ({
      id: t.id,
      title: t.title,
      preview: t.preview,
      duration: t.duration,
      album: { id: t.album.id, title: t.album.title, cover: t.album.cover_medium ?? null },
    }));
  } catch {
    return [];
  }
}

export async function getDeezerArtistAlbums(deezerId: number): Promise<
  { id: number; title: string; cover: string | null; releaseDate: string | null; nbTracks: number; type: string; link: string | null }[]
> {
  try {
    const res = await fetch(`https://api.deezer.com/artist/${deezerId}/albums?limit=50`);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      data?: { id: number; title: string; cover_medium?: string; release_date?: string; nb_tracks?: number; record_type?: string; link?: string }[];
    };
    return (data.data ?? []).map((a) => ({
      id: a.id,
      title: a.title,
      cover: a.cover_medium ?? null,
      releaseDate: a.release_date ?? null,
      nbTracks: a.nb_tracks ?? 0,
      type: a.record_type ?? "album",
      link: a.link ?? null,
    }));
  } catch {
    return [];
  }
}

// --- Genius (lyrics, annotations, credits, song relationships) ---

const GENIUS_TOKEN = process.env.GENIUS_ACCESS_TOKEN;

async function geniusFetch(path: string) {
  if (!GENIUS_TOKEN) return null;
  try {
    const res = await fetch(`https://api.genius.com${path}`, {
      headers: { Authorization: `Bearer ${GENIUS_TOKEN}` },
    });
    if (!res.ok) return null;
    return ((await res.json()) as { response: unknown }).response;
  } catch {
    return null;
  }
}

export async function searchGenius(
  track: string,
  artist: string
): Promise<{ id: number | null; url: string | null; artistId: number | null; artistUrl: string | null }> {
  const data = (await geniusFetch(
    `/search?q=${encodeURIComponent(`${track} ${artist}`)}`
  )) as { hits?: { result: { id: number; url: string; primary_artist: { id: number; url: string } } }[] } | null;

  const hit = data?.hits?.[0]?.result;
  if (!hit) return { id: null, url: null, artistId: null, artistUrl: null };

  return {
    id: hit.id,
    url: hit.url,
    artistId: hit.primary_artist?.id ?? null,
    artistUrl: hit.primary_artist?.url ?? null,
  };
}

export async function getGeniusSong(songId: number): Promise<{
  title: string;
  url: string;
  writersAndProducers: { writers: string[]; producers: string[] };
  relationships: { type: string; songs: { title: string; artist: string; url: string }[] }[];
  album: { name: string; url: string; image: string | null } | null;
  releaseDate: string | null;
  description: string | null;
} | null> {
  const data = (await geniusFetch(`/songs/${songId}`)) as {
    song?: {
      title: string;
      url: string;
      writer_artists?: { name: string }[];
      producer_artists?: { name: string }[];
      song_relationships?: { relationship_type: string; songs: { title: string; url: string; primary_artist: { name: string } }[] }[];
      album?: { name: string; url: string; cover_art_url?: string };
      release_date_for_display?: string;
      description?: { plain?: string };
    };
  } | null;

  const song = data?.song;
  if (!song) return null;

  return {
    title: song.title,
    url: song.url,
    writersAndProducers: {
      writers: song.writer_artists?.map((w) => w.name) ?? [],
      producers: song.producer_artists?.map((p) => p.name) ?? [],
    },
    relationships: (song.song_relationships ?? [])
      .filter((r) => r.songs.length > 0)
      .map((r) => ({
        type: r.relationship_type,
        songs: r.songs.map((s) => ({
          title: s.title,
          artist: s.primary_artist?.name ?? "",
          url: s.url,
        })),
      })),
    album: song.album
      ? { name: song.album.name, url: song.album.url, image: song.album.cover_art_url ?? null }
      : null,
    releaseDate: song.release_date_for_display ?? null,
    description: song.description?.plain ?? null,
  };
}

export async function getGeniusSongAnnotations(songId: number): Promise<
  { body: string; referentText: string; votes: number }[]
> {
  const data = (await geniusFetch(`/referents?song_id=${songId}&per_page=10&text_format=plain`)) as {
    referents?: {
      fragment: string;
      annotations: { body: { plain: string }; votes_total: number }[];
    }[];
  } | null;

  if (!data?.referents) return [];

  return data.referents
    .filter((r) => r.annotations.length > 0)
    .map((r) => ({
      referentText: r.fragment,
      body: r.annotations[0].body.plain,
      votes: r.annotations[0].votes_total,
    }))
    .sort((a, b) => b.votes - a.votes);
}

export async function getGeniusArtist(artistId: number): Promise<{
  name: string;
  url: string;
  image: string | null;
  description: string | null;
} | null> {
  const data = (await geniusFetch(`/artists/${artistId}`)) as {
    artist?: {
      name: string;
      url: string;
      image_url?: string;
      description?: { plain?: string };
    };
  } | null;

  const a = data?.artist;
  if (!a) return null;

  return {
    name: a.name,
    url: a.url,
    image: a.image_url ?? null,
    description: a.description?.plain ?? null,
  };
}

// --- Genius lyrics scraping ---

export async function getLrcLibLyrics(track: string, artist: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://lrclib.net/api/search?track_name=${encodeURIComponent(track)}&artist_name=${encodeURIComponent(artist)}`,
      { headers: { "User-Agent": "qr8ed/1.0" } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;
    const best = data[0];
    const plain = best.plainLyrics;
    if (plain && typeof plain === "string" && plain.length > 20) return plain;
    return null;
  } catch {
    return null;
  }
}

export async function getGeniusLyrics(geniusUrl: string): Promise<string | null> {
  try {
    const res = await fetch(geniusUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    if (!res.ok) return null;
    const html = await res.text();

    // Extract lyrics containers — need to handle nested divs properly
    const containers: string[] = [];
    const startRe = /data-lyrics-container="true"[^>]*>/g;
    let startMatch: RegExpExecArray | null;
    while ((startMatch = startRe.exec(html)) !== null) {
      let depth = 1;
      let i = startMatch.index + startMatch[0].length;
      const start = i;
      while (i < html.length && depth > 0) {
        if (html.startsWith("<div", i)) depth++;
        else if (html.startsWith("</div>", i)) {
          depth--;
          if (depth === 0) break;
        }
        i++;
      }
      containers.push(html.slice(start, i));
    }
    if (containers.length > 0) {
      return cleanLyricsHtml(containers.join("\n"));
    }

    // Fallback: try Lyrics__Container class
    const fallbackContainers: string[] = [];
    const classRe = /<div class="Lyrics__Container[^"]*"[^>]*>/g;
    let classMatch: RegExpExecArray | null;
    while ((classMatch = classRe.exec(html)) !== null) {
      let depth = 1;
      let i = classMatch.index + classMatch[0].length;
      const start = i;
      while (i < html.length && depth > 0) {
        if (html.startsWith("<div", i)) depth++;
        else if (html.startsWith("</div>", i)) {
          depth--;
          if (depth === 0) break;
        }
        i++;
      }
      fallbackContainers.push(html.slice(start, i));
    }
    if (fallbackContainers.length > 0) {
      return cleanLyricsHtml(fallbackContainers.join("\n"));
    }

    return null;
  } catch {
    return null;
  }
}

export async function getGoogleLyrics(track: string, artist: string): Promise<string | null> {
  try {
    const query = `${track} ${artist} lyrics`;
    const res = await fetch(
      `https://www.google.com/search?q=${encodeURIComponent(query)}`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        },
      }
    );
    if (!res.ok) return null;
    const html = await res.text();

    // Google shows lyrics in a div with data-lyricid or in spans within lyrics card
    const lyricsMatch = html.match(
      /<div[^>]*data-lyricid[^>]*>([\s\S]*?)<\/div>/
    );
    if (lyricsMatch) {
      return cleanLyricsHtml(lyricsMatch[1]);
    }

    // Google also puts lyrics in jscontroller="MjVLYe" containers
    const jsMatch = html.match(
      /jscontroller="MjVLYe"[^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/
    );
    if (jsMatch) {
      return cleanLyricsHtml(jsMatch[1]);
    }

    // Try extracting from the lyrics knowledge panel spans
    const spanMatches: string[] = [];
    const spanRe =
      /<span class="[^"]*"[^>]*jsname="[^"]*"[^>]*>([\s\S]*?)<\/span>/g;
    let sm: RegExpExecArray | null;
    while ((sm = spanRe.exec(html)) !== null) {
      const text = sm[1].replace(/<[^>]+>/g, "").trim();
      if (text.length > 0) spanMatches.push(text);
    }
    // Google lyrics sections usually have many spans with individual lines
    if (spanMatches.length > 10) {
      const lyrics = spanMatches.join("\n");
      if (lyrics.length > 100) return lyrics;
    }

    return null;
  } catch {
    return null;
  }
}

function cleanLyricsHtml(html: string): string {
  let text = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!text || text.length < 20) return null as unknown as string;
  return text;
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
  geniusId: string | null;
  geniusUrl: string | null;
  geniusArtistId: string | null;
  geniusArtistUrl: string | null;
  spotifyArtistUrl: string | null;
  spotifyAlbumUrl: string | null;
}> {
  const [itunes, deezer, mb, genius] = await Promise.all([
    searchItunes(trackName, artistName),
    searchDeezer(trackName, artistName),
    searchMusicBrainz(trackName, artistName),
    searchGenius(trackName, artistName),
  ]);

  let image = itunes.artworkUrl ?? deezer.albumCover ?? null;

  if (!image && mb.releaseGroupMbid) {
    image = await getCoverArt(mb.releaseGroupMbid);
  }

  const spotifySearchUrl = `https://open.spotify.com/search/${encodeURIComponent(`${trackName} ${artistName}`)}`;

  return {
    image,
    previewUrl: deezer.previewUrl,
    spotifyUrl: spotifySearchUrl,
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
    geniusId: genius.id?.toString() ?? null,
    geniusUrl: genius.url,
    geniusArtistId: genius.artistId?.toString() ?? null,
    geniusArtistUrl: genius.artistUrl,
    spotifyArtistUrl: `https://open.spotify.com/search/${encodeURIComponent(artistName)}`,
    spotifyAlbumUrl: null as string | null,
  };
}
