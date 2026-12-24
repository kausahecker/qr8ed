"use client";

import { useEffect, useState } from "react";
import { Star } from "lucide-react";

type Props = {
  entityType: "track" | "artist" | "release" | "playlist";
  entityId: string;
  className?: string;
};

export default function RatingButton({ entityType, entityId, className }: Props) {
  const [rating, setRating] = useState<number>(0);
  const [hover, setHover] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch(`/api/ratings?entityType=${entityType}&entityId=${entityId}`)
      .then((r) => r.json())
      .then((d) => {
        setRating(d.value ?? 0);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, [entityType, entityId]);

  const submit = async (value: number) => {
    if (busy) return;
    const newValue = value === rating ? 0 : value;
    const prev = rating;
    setRating(newValue);
    setBusy(true);
    try {
      if (newValue === 0) {
        await fetch("/api/ratings", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ entityType, entityId }),
        });
      } else {
        await fetch("/api/ratings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ entityType, entityId, value: newValue }),
        });
      }
    } catch {
      setRating(prev);
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) return null;

  return (
    <div className={`inline-flex items-center gap-0.5 ${className ?? ""}`}>
      {[1, 2, 3, 4, 5].map((v) => {
        const active = v <= (hover || rating);
        return (
          <button
            key={v}
            onClick={() => submit(v)}
            onMouseEnter={() => setHover(v)}
            onMouseLeave={() => setHover(0)}
            onTouchStart={() => setHover(v)}
            onTouchEnd={() => setHover(0)}
            disabled={busy}
            className={`p-0.5 transition-all ${
              active
                ? "text-amber-400 scale-110"
                : "text-muted-foreground/30 hover:text-amber-400/50"
            } disabled:opacity-50`}
            title={v === rating ? "Remove rating" : `Rate ${v}/5`}
          >
            <Star className={`h-4 w-4 ${active ? "fill-amber-400" : ""}`} />
          </button>
        );
      })}
    </div>
  );
}
