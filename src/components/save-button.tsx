"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";

type Props = {
  type: "track" | "artist" | "release" | "snippet";
  entityId: string;
  name: string;
  artist?: string;
  image?: string;
  slug: string;
  className?: string;
};

export default function SaveButton({ type, entityId, name, artist, image, slug, className }: Props) {
  const [saved, setSaved] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/library/saved?type=${type}`)
      .then((r) => r.json())
      .then((d) => {
        const found = (d.items ?? []).some((i: { entityId: string; slug?: string }) => i.slug === slug || i.entityId === entityId);
        setSaved(found);
      })
      .catch(() => {});
  }, [type, entityId, slug]);

  const toggle = async () => {
    if (saved === null || busy) return;
    setBusy(true);
    const wasSaved = saved;
    setSaved(!wasSaved);

    try {
      if (wasSaved) {
        await fetch("/api/library/saved", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type, entityId, slug }),
        });
      } else {
        await fetch("/api/library/saved", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type, entityId, name, artist, image, slug }),
        });
      }
    } catch {
      setSaved(wasSaved);
    } finally {
      setBusy(false);
    }
  };

  if (saved === null) return null;

  return (
    <button
      onClick={toggle}
      disabled={busy}
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ring-1 transition-all press ${
        saved
          ? "bg-accent/10 text-accent ring-accent/30 hover:bg-accent/20 active:bg-accent/20"
          : "ring-border text-muted-foreground hover:text-foreground active:text-foreground hover:bg-white/[0.04] active:bg-white/[0.04]"
      } disabled:opacity-50 ${className ?? ""}`}
      title={saved ? `Remove ${type} from library` : `Save ${type} to library`}
    >
      <Heart className={`h-4 w-4 ${saved ? "fill-accent text-accent" : ""}`} />
      {saved ? "Saved" : "Save"}
    </button>
  );
}
