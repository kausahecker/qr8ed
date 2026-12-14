import { NextRequest, NextResponse } from "next/server";
import { encode } from "next-auth/jwt";
import { prisma } from "@/lib/db";

function generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function POST() {
  try {
    await prisma.mobileLogin.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });

    let code = generateCode();
    let attempts = 0;
    while (attempts < 10) {
      const existing = await prisma.mobileLogin.findUnique({ where: { code } });
      if (!existing) break;
      code = generateCode();
      attempts++;
    }

    const login = await prisma.mobileLogin.create({
      data: {
        code,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    return NextResponse.json({ code: login.code, id: login.id });
  } catch (e) {
    console.error("mobile-code create error:", e);
    return NextResponse.json({ error: "Failed to create code" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  try {
    const login = await prisma.mobileLogin.findUnique({ where: { id } });

    if (!login) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (login.expiresAt < new Date()) {
      return NextResponse.json({ status: "expired" });
    }

    if (login.status === "approved" && login.userId) {
      const user = await prisma.user.findUnique({
        where: { id: login.userId },
        select: { id: true, email: true, name: true, image: true },
      });

      if (!user) {
        return NextResponse.json({ status: "error" });
      }

      const account = await prisma.account.findFirst({
        where: { userId: user.id, provider: "google" },
      });

      const sessionToken = await encode({
        token: {
          sub: user.id,
          email: user.email,
          name: user.name,
          picture: user.image,
          dbId: user.id,
          accessToken: account?.accessToken ?? undefined,
          refreshToken: account?.refreshToken ?? undefined,
          expiresAt: account?.expiresAt ?? undefined,
        },
        secret: process.env.NEXTAUTH_SECRET!,
      });

      await prisma.mobileLogin.delete({ where: { id } });

      return NextResponse.json({ status: "approved", token: sessionToken });
    }

    return NextResponse.json({ status: login.status });
  } catch (e) {
    console.error("mobile-code poll error:", e);
    return NextResponse.json({ error: "Failed to check status" }, { status: 500 });
  }
}
