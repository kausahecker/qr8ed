"use client";

import { SessionProvider } from "next-auth/react";
import { YouTubePlayerProvider } from "@/lib/youtube-player-context";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <YouTubePlayerProvider>{children}</YouTubePlayerProvider>
    </SessionProvider>
  );
}
