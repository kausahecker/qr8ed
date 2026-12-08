import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET() {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const desktopScrobble = await prisma.scrobble.findFirst({
    where: { userId: user.id, source: "device-connector" },
    orderBy: { timestamp: "desc" },
    select: { timestamp: true, device: true },
  });

  return NextResponse.json({
    desktop: desktopScrobble
      ? { installed: true, lastSeen: desktopScrobble.timestamp, device: desktopScrobble.device }
      : { installed: false },
  });
}
