import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";


export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiToken = process.env.AUDD_API_TOKEN;
  if (!apiToken) {
    return NextResponse.json(
      { error: "Music recognition is not configured" },
      { status: 503 }
    );
  }

  try {
    const formData = await request.formData();
    const audioFile = formData.get("audio") as File | null;

    if (!audioFile) {
      return NextResponse.json(
        { error: "No audio file provided" },
        { status: 400 }
      );
    }

    const auddForm = new FormData();
    auddForm.append("api_token", apiToken);
    auddForm.append("file", audioFile);
    auddForm.append("return", "spotify,deezer,apple_music");

    const auddRes = await fetch("https://api.audd.io/", {
      method: "POST",
      body: auddForm,
    });

    const auddData = await auddRes.json();

    if (auddData.status === "error") {
      return NextResponse.json(
        { error: auddData.error?.error_message ?? "Recognition failed" },
        { status: 502 }
      );
    }

    const result = auddData.result;
    if (!result) {
      return NextResponse.json({ match: null });
    }

    return NextResponse.json({
      match: {
        title: result.title ?? null,
        artist: result.artist ?? null,
        album: result.album ?? null,
        releaseDate: result.release_date ?? null,
        image:
          result.spotify?.album?.images?.[0]?.url ??
          result.deezer?.album?.cover_big ??
          null,
        spotify: result.spotify
          ? {
              id: result.spotify.id,
              url: result.spotify.external_urls?.spotify ?? null,
              albumId: result.spotify.album?.id ?? null,
              artistId: result.spotify.artists?.[0]?.id ?? null,
              previewUrl: result.spotify.preview_url ?? null,
            }
          : null,
        deezer: result.deezer
          ? {
              id: String(result.deezer.id),
              url: result.deezer.link ?? null,
            }
          : null,
        appleMusic: result.apple_music
          ? {
              url: result.apple_music.url ?? null,
            }
          : null,
        timecode: result.timecode ?? null,
        songLink: result.song_link ?? null,
      },
    });
  } catch (e) {
    console.error("Recognition error:", e);
    return NextResponse.json(
      { error: "Recognition request failed" },
      { status: 500 }
    );
  }
}
