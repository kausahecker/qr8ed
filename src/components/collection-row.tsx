"use client";

import { useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Music, User, Disc3 } from "lucide-react";
import EntityLink from "@/components/entity-link";

type CollectionItem = {
  type: "track" | "artist" | "album" | "user" | "playlist";
  id: string;
  name: string;
  subtitle?: string;
  image?: string | null;
  slug?: string;
  extra?: Record<string, unknown>;
};

type Props = {
  title: string;
  description: string;
  items: CollectionItem[];
};

function TrackCard({ item }: { item: CollectionItem }) {
  return (
    <EntityLink
      track={item.name}
      artist={item.subtitle ?? ""}
      album={(item.extra?.album as string) ?? undefined}
      type="track"
      className="group flex flex-col shrink-0 w-[160px] text-left"
    >
      <div className="relative aspect-square overflow-hidden rounded-xl bg-surface ring-1 ring-border shadow-md transition-all group-hover:ring-accent/30 group-hover:shadow-lg">
        {item.image ? (
          <img src={item.image} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted">
            <Music className="h-8 w-8 opacity-40" />
          </div>
        )}
        {item.extra?.friendImage && (
          <img
            src={item.extra.friendImage as string}
            alt=""
            className="absolute bottom-1.5 right-1.5 h-6 w-6 rounded-full ring-2 ring-background"
            referrerPolicy="no-referrer"
          />
        )}
      </div>
      <p className="mt-2 truncate text-sm font-medium transition-colors group-hover:text-accent">{item.name}</p>
      <p className="truncate text-xs text-muted">
        {item.extra?.friendName ? `${item.extra.friendName} · ` : ""}
        {item.extra?.plays ? `${item.extra.plays} plays · ` : ""}
        {item.subtitle}
      </p>
    </EntityLink>
  );
}

function ArtistCard({ item }: { item: CollectionItem }) {
  return (
    <EntityLink
      artist={item.name}
      type="artist"
      className="group flex flex-col items-center shrink-0 w-[130px] text-center"
    >
      <div className="h-[100px] w-[100px] overflow-hidden rounded-full bg-surface ring-1 ring-border shadow-md transition-all group-hover:ring-accent/30 group-hover:shadow-lg">
        {item.image ? (
          <img src={item.image} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted">
            <User className="h-8 w-8 opacity-40" />
          </div>
        )}
      </div>
      <p className="mt-2 truncate text-sm font-medium transition-colors group-hover:text-accent w-full">{item.name}</p>
      {item.subtitle && <p className="truncate text-xs text-muted w-full">{item.subtitle}</p>}
    </EntityLink>
  );
}

function AlbumCard({ item }: { item: CollectionItem }) {
  return (
    <EntityLink
      artist={item.subtitle?.split(" · ")[0] ?? ""}
      album={item.name}
      type="album"
      className="group flex flex-col shrink-0 w-[160px] text-left"
    >
      <div className="aspect-square overflow-hidden rounded-xl bg-surface ring-1 ring-border shadow-md transition-all group-hover:ring-accent/30 group-hover:shadow-lg">
        {item.image ? (
          <img src={item.image} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted">
            <Disc3 className="h-8 w-8 opacity-40" />
          </div>
        )}
      </div>
      <p className="mt-2 truncate text-sm font-medium transition-colors group-hover:text-accent">{item.name}</p>
      {item.subtitle && <p className="truncate text-xs text-muted">{item.subtitle}</p>}
    </EntityLink>
  );
}

function UserCard({ item }: { item: CollectionItem }) {
  return (
    <Link
      href={`/user/${item.id}`}
      className="group flex flex-col items-center shrink-0 w-[130px] text-center"
    >
      <div className="h-[100px] w-[100px] overflow-hidden rounded-full bg-surface ring-1 ring-border shadow-md transition-all group-hover:ring-accent/30 group-hover:shadow-lg">
        {item.image ? (
          <img src={item.image} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" referrerPolicy="no-referrer" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted">
            <User className="h-8 w-8 opacity-40" />
          </div>
        )}
      </div>
      <p className="mt-2 truncate text-sm font-medium transition-colors group-hover:text-accent w-full">{item.name}</p>
      {item.subtitle && <p className="truncate text-xs text-muted w-full">{item.subtitle}</p>}
    </Link>
  );
}

function ItemCard({ item }: { item: CollectionItem }) {
  switch (item.type) {
    case "track": return <TrackCard item={item} />;
    case "artist": return <ArtistCard item={item} />;
    case "album": return <AlbumCard item={item} />;
    case "user": return <UserCard item={item} />;
    default: return null;
  }
}

export default function CollectionRow({ title, description, items }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (dir: "left" | "right") => {
    if (!scrollRef.current) return;
    const amount = scrollRef.current.clientWidth * 0.7;
    scrollRef.current.scrollBy({ left: dir === "left" ? -amount : amount, behavior: "smooth" });
  };

  return (
    <div>
      <div className="flex items-end justify-between mb-3">
        <div>
          <h3 className="text-sm font-bold tracking-tight">{title}</h3>
          <p className="text-xs text-muted mt-0.5">{description}</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => scroll("left")}
            className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-surface transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => scroll("right")}
            className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-surface transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div
        ref={scrollRef}
        className="flex gap-4 overflow-x-auto scrollbar-hide pb-2"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {items.map((item) => (
          <ItemCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}
