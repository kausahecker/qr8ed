import { getToken } from "next-auth/jwt";
import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/db";

export async function getAuthUser() {
  const cookieStore = await cookies();
  const headerStore = await headers();

  const headerObj: Record<string, string> = {};
  headerStore.forEach((value, key) => {
    headerObj[key] = value;
  });

  const token = await getToken({
    req: {
      cookies: Object.fromEntries(
        cookieStore.getAll().map((c) => [c.name, c.value])
      ),
      headers: headerObj,
    } as Parameters<typeof getToken>[0]["req"],
    secret: process.env.NEXTAUTH_SECRET,
  });

  if (!token?.email) return null;

  const user = await prisma.user.findUnique({
    where: { email: token.email },
    select: { id: true, email: true, name: true, image: true },
  });

  return user;
}
