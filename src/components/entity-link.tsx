"use client";

import { useCallback, type ReactNode, type MouseEvent } from "react";
import { useRouter } from "next/navigation";

type EntityLinkProps = {
  track?: string;
  artist?: string;
  album?: string | null;
  spotifyId?: string;
  type: "track" | "artist" | "album";
  className?: string;
  children: ReactNode;
};

export default function EntityLink({ track, artist, album, spotifyId, type, className, children }: EntityLinkProps) {
  const router = useRouter();

  const handleClick = useCallback(
    (e: MouseEvent) => {
      e.preventDefault();
      const params = new URLSearchParams();
      if (track) params.set("track", track);
      if (artist) params.set("artist", artist);
      if (album) params.set("album", album);
      if (spotifyId) params.set("spotifyId", spotifyId);
      params.set("type", type);

      fetch(`/api/music/resolve?${params}`)
        .then((r) => r.json())
        .then((d) => {
          if (d.slug && d.type) {
            router.push(`/${d.type}/${d.slug}`);
          }
        })
        .catch(() => {});
    },
    [track, artist, album, spotifyId, type, router]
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
