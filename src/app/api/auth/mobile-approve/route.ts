import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function POST(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const { code } = await req.json();
  if (!code || typeof code !== "string") {
    return NextResponse.json({ error: "Missing code" }, { status: 400 });
  }

  const normalized = code.toUpperCase().replace(/[^A-Z0-9]/g, "");

  try {
    const login = await prisma.mobileLogin.findUnique({
      where: { code: normalized },
    });

    if (!login) {
      return NextResponse.json({ error: "Invalid code" }, { status: 404 });
    }

    if (login.expiresAt < new Date()) {
      await prisma.mobileLogin.delete({ where: { id: login.id } });
      return NextResponse.json({ error: "Code expired" }, { status: 410 });
    }

    if (login.status !== "pending") {
      return NextResponse.json({ error: "Code already used" }, { status: 409 });
    }

    await prisma.mobileLogin.update({
      where: { id: login.id },
      data: { status: "approved", userId: user.id },
    });

    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("mobile-approve error:", e);
    return NextResponse.json({ error: "Failed to approve" }, { status: 500 });
  }
}
