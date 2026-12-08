import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";
import { getActiveAudioDevice } from "@/lib/bluetooth-devices";

// GET: Get the currently active audio output device
export async function GET() {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const deviceName = await getActiveAudioDevice();

  if (!deviceName) return NextResponse.json({ active: null });

  // Try to match to a registered BT device
  const device = await prisma.bluetoothDevice.findFirst({
    where: {
      userId: user.id,
      name: { contains: deviceName, mode: "insensitive" },
    },
  });

  return NextResponse.json({
    active: {
      name: deviceName,
      device: device ?? null,
    },
  });
}

// POST: Desktop app reports which device audio is playing through
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!body?.deviceName) return NextResponse.json({ error: "deviceName required" }, { status: 400 });

  // Try to match and update lastSeen
  const device = await prisma.bluetoothDevice.findFirst({
    where: {
      userId: user.id,
      OR: [
        { name: { contains: body.deviceName, mode: "insensitive" } },
        { mac: body.mac ?? "" },
      ],
    },
  });

  if (device) {
    await prisma.bluetoothDevice.update({
      where: { id: device.id },
      data: { lastSeen: new Date() },
    });
  }

  return NextResponse.json({ matched: device ?? null });
}
