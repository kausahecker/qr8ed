"use client";

import { useCallback, useState, type ReactNode, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

type EntityLinkProps = {
  track?: string;
  artist?: string;
  release?: string | null;
  spotifyId?: string;
  type: "track" | "artist" | "release" | "snippet";
  className?: string;
  children: ReactNode;
};

export default function EntityLink({ track, artist, release, spotifyId, type, className, children }: EntityLinkProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleClick = useCallback(
    (e: MouseEvent) => {
      e.preventDefault();
      if (loading) return;
      setLoading(true);

      if (type === "snippet" && spotifyId) {
        router.push(`/snippet/${spotifyId}`);
        setLoading(false);
        return;
      }

      const params = new URLSearchParams();
      if (track) params.set("track", track);
      if (artist) params.set("artist", artist);
      if (release) params.set("release", release);
      if (spotifyId) params.set("spotifyId", spotifyId);
      params.set("type", type);

      fetch(`/api/music/resolve?${params}`)
        .then((r) => {
          if (!r.ok) throw new Error(`${r.status}`);
          return r.json();
        })
        .then((d) => {
          if (d.slug && d.type) {
            router.push(`/${d.type}/${d.slug}`);
          } else {
            toast.error("Couldn't find that page");
          }
        })
        .catch(() => {
          toast.error("Failed to load — try again");
        })
        .finally(() => setLoading(false));
    },
    [track, artist, release, spotifyId, type, router, loading]
  );

  return (
    <a
      href="#"
      onClick={handleClick}
      className={`cursor-pointer transition-colors ${className ?? ""}`}
    >
      {children}
    </a>
  );
}
