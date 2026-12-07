import { NextRequest, NextResponse } from "next/server";
import { getUserProfile } from "@/lib/spotify-public";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const { userId } = await params;

  if (!userId || userId.length > 60) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  const profile = await getUserProfile(userId);

  if (!profile) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json({
    id: profile.id,
    displayName: profile.display_name ?? null,
    image: profile.images?.[0]?.url ?? null,
  });
}
