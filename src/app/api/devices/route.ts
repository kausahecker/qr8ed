import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

// GET: List all registered devices for the user
export async function GET() {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const devices = await prisma.bluetoothDevice.findMany({
    where: { userId: user.id },
    orderBy: { lastSeen: "desc" },
  });

  return NextResponse.json({ devices });
}

// POST: Sync devices from desktop client scan
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));

  if (body.action === "sync" && Array.isArray(body.devices)) {
    const found: { mac: string; name: string; deviceType: string; icon: string }[] = body.devices;

    const results = [];
    for (const dev of found) {
      if (!dev.mac || !dev.name) continue;
      const existing = await prisma.bluetoothDevice.findUnique({
        where: { userId_mac: { userId: user.id, mac: dev.mac } },
      });

      if (existing) {
        const updated = await prisma.bluetoothDevice.update({
          where: { id: existing.id },
          data: { name: dev.name, lastSeen: new Date() },
        });
        results.push({ ...updated, isNew: false });
      } else {
        const created = await prisma.bluetoothDevice.create({
          data: {
            userId: user.id,
            mac: dev.mac,
            name: dev.name,
            deviceType: dev.deviceType || "audio",
            icon: dev.icon || "🎵",
            lastSeen: new Date(),
            firstSeen: new Date(),
          },
        });
        results.push({ ...created, isNew: true });
      }
    }

    return NextResponse.json({ devices: results, scanned: found.length });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

// PATCH: Update a device (rename, toggle allowed, change type)
export async function PATCH(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!body?.id) return NextResponse.json({ error: "Device id required" }, { status: 400 });

  const device = await prisma.bluetoothDevice.findFirst({
    where: { id: body.id, userId: user.id },
  });
  if (!device) return NextResponse.json({ error: "Device not found" }, { status: 404 });

  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.isAllowed !== undefined) data.isAllowed = body.isAllowed;
  if (body.deviceType !== undefined) data.deviceType = body.deviceType;
  if (body.icon !== undefined) data.icon = body.icon;

  const updated = await prisma.bluetoothDevice.update({
    where: { id: device.id },
    data,
  });

  return NextResponse.json({ device: updated });
}

// DELETE: Remove a device
export async function DELETE(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Device id required" }, { status: 400 });

  const device = await prisma.bluetoothDevice.findFirst({
    where: { id, userId: user.id },
  });
  if (!device) return NextResponse.json({ error: "Device not found" }, { status: 404 });

  await prisma.bluetoothDevice.delete({ where: { id: device.id } });

  return NextResponse.json({ ok: true });
}
