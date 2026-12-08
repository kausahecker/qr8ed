import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET() {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Find all distinct clients that have scrobbled for this user
  const recentByClient = await prisma.scrobble.findMany({
    where: { userId: user.id, clientId: { not: null } },
    distinct: ["clientId"],
    orderBy: { timestamp: "desc" },
    select: { timestamp: true, device: true, clientId: true, app: true },
  });

  // Fallback: check for any scrobble with a device set (pre-clientId scrobbles)
  const hasLegacyDesktop = recentByClient.length === 0
    ? await prisma.scrobble.findFirst({
        where: { userId: user.id, device: { not: null } },
        orderBy: { timestamp: "desc" },
        select: { timestamp: true, device: true },
      })
    : null;

  const clients = recentByClient.map((s) => ({
    clientId: s.clientId,
    device: s.device,
    app: s.app,
    lastSeen: s.timestamp,
  }));

  // Legacy desktop detection for clients that don't send clientId yet
  const desktop = hasLegacyDesktop
    ? { installed: true, lastSeen: hasLegacyDesktop.timestamp, device: hasLegacyDesktop.device }
    : clients.length > 0
      ? { installed: true, lastSeen: clients[0].lastSeen, device: clients[0].device }
      : { installed: false };

  return NextResponse.json({ desktop, clients });
}
