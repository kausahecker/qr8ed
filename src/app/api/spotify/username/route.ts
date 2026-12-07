import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { spotifyUsername: true },
  });

  return NextResponse.json({ spotifyUsername: user?.spotifyUsername ?? null });
}

export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { spotifyUsername } = (await req.json()) as { spotifyUsername: string | null };

  if (spotifyUsername && (spotifyUsername.length > 60 || !/^[a-zA-Z0-9._-]+$/.test(spotifyUsername))) {
    return NextResponse.json({ error: "Invalid Spotify username" }, { status: 400 });
  }

  await prisma.user.update({
    where: { email: session.user.email },
    data: { spotifyUsername: spotifyUsername || null },
  });

  return NextResponse.json({ spotifyUsername });
}
