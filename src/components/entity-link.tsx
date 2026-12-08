"use client";

import { useCallback, type ReactNode, type MouseEvent } from "react";
import { useRouter } from "next/navigation";

type EntityLinkProps = {
  track?: string;
  artist?: string;
  album?: string | null;
  type: "track" | "artist" | "album";
  className?: string;
  children: ReactNode;
};

export default function EntityLink({ track, artist, album, type, className, children }: EntityLinkProps) {
  const router = useRouter();

  const handleClick = useCallback(
    (e: MouseEvent) => {
      e.preventDefault();
      const params = new URLSearchParams();
      if (track) params.set("track", track);
      if (artist) params.set("artist", artist);
      if (album) params.set("album", album);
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
    [track, artist, album, type, router]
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
