"use client";

import { SessionProvider } from "next-auth/react";
import { YouTubePlayerProvider } from "@/lib/youtube-player-context";
import { Toaster } from "sonner";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <YouTubePlayerProvider>{children}</YouTubePlayerProvider>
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
