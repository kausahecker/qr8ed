import type { AuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { prisma } from "@/lib/db";

export const authOptions: AuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async signIn({ user, profile }) {
      if (!user.email) return false;
      await prisma.user.upsert({
        where: { email: user.email },
        update: {
          name: user.name ?? profile?.name,
          image: user.image,
        },
        create: {
          email: user.email,
          name: user.name ?? profile?.name,
          image: user.image,
        },
      });
      return true;
    },
    async session({ session, token }) {
      if (session.user) {
        const dbUser = await prisma.user.findUnique({
          where: { email: session.user.email! },
          select: { id: true },
        });
        session.user.id = dbUser?.id ?? token.sub!;
      }
      return session;
    },
  },
};
