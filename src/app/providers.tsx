"use client";

import { SessionProvider, useSession } from "next-auth/react";
import { YouTubePlayerProvider } from "@/lib/youtube-player-context";
import { Toaster } from "sonner";
import NowPlayingBar from "@/components/now-playing-bar";
import BottomNav from "@/components/bottom-nav";

function PersistentUI() {
  const { data: session } = useSession();
  if (!session) return null;
  return (
    <>
      <NowPlayingBar />
      <BottomNav />
    </>
  );
}

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <YouTubePlayerProvider>
        {children}
        <PersistentUI />
      </YouTubePlayerProvider>
      <Toaster
        position="bottom-center"
        theme="dark"
        toastOptions={{
          style: { background: "hsl(var(--surface))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" },
        }}
      />
    </SessionProvider>
  );
}
