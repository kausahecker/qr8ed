"use client";

import { useRef, useState, useCallback } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Music, User, ListMusic, LayoutGrid, Eye, EyeOff, Headphones, GripVertical } from "lucide-react";
import EntityLink from "@/components/entity-link";
import { useImageColor } from "@/lib/use-image-color";

type CollectionItem = {
  type: "track" | "artist" | "release" | "snippet" | "user" | "playlist" | "collection";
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
  collectionKey?: string;
  hidden?: boolean;
  onToggleHidden?: () => void;
  dragHandleProps?: {
    onDragStart: (e: React.DragEvent) => void;
    onDragEnd: (e: React.DragEvent) => void;
    onDragOver: (e: React.DragEvent) => void;
    onDrop: (e: React.DragEvent) => void;
    draggable: boolean;
  };
};

function TrackCard({ item }: { item: CollectionItem }) {
  return (
    <EntityLink
      track={item.name}
      artist={item.subtitle ?? ""}
      release={(item.extra?.release as string) ?? undefined}
      type="track"
      className="group flex flex-col items-center shrink-0 w-[140px] text-center"
    >
      <div className="relative aspect-square w-full">
        <div
          className="h-full w-full rounded-full transition-transform duration-700 group-hover:rotate-[30deg] group-active:rotate-[30deg]"
          style={{
            background: `
              radial-gradient(circle at center, transparent 36%, #18181b 37%, #18181b 38%, transparent 39%),
              radial-gradient(circle at center, transparent 44%, #1f1f23 44.5%, #1f1f23 45%, transparent 45.5%),
              radial-gradient(circle at center, transparent 52%, #18181b 52.5%, #18181b 53%, transparent 53.5%),
              radial-gradient(circle at center, transparent 60%, #1f1f23 60.5%, #1f1f23 61%, transparent 61.5%),
              radial-gradient(circle at center, transparent 68%, #18181b 68.5%, #18181b 69%, transparent 69.5%),
              radial-gradient(circle at center, transparent 76%, #1f1f23 76.5%, #1f1f23 77%, transparent 77.5%),
              radial-gradient(circle at center, transparent 84%, #18181b 84.5%, #18181b 85%, transparent 85.5%),
              radial-gradient(circle at center, transparent 92%, #1f1f23 92.5%, #1f1f23 93%, transparent 93.5%),
              radial-gradient(circle, #111113 98%, #09090b 100%)
            `,
            boxShadow: "0 0 0 1px #1f1f23, 0 4px 16px rgba(0,0,0,0.5)",
          }}
        >
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="h-[42%] w-[42%] rounded-full overflow-hidden ring-2 ring-[#2a2a2e] shadow-inner">
              {item.image ? (
                <img src={item.image} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full bg-surface flex items-center justify-center">
                  <Music className="h-5 w-5 text-muted" />
                </div>
              )}
            </div>
          </div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-background ring-1 ring-[#2a2a2e]" />
        </div>
        {typeof item.extra?.friendImage === "string" && (
          <img
            src={item.extra.friendImage}
            alt=""
            className="absolute bottom-0 right-0 h-6 w-6 rounded-full ring-2 ring-background z-10"
            referrerPolicy="no-referrer"
          />
        )}
      </div>
      <p className="mt-2 truncate text-sm font-medium tracking-tight transition-colors group-hover:text-accent group-active:text-accent w-full">{item.name}</p>
      <p className="truncate text-xs text-muted w-full">
        {item.extra?.friendName ? `${item.extra.friendName} · ` : ""}
        {item.extra?.plays ? `${item.extra.plays} ${(item.extra.plays as number) === 1 ? "play" : "plays"} · ` : ""}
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
      <div className="h-[100px] w-[100px] overflow-hidden rounded-full bg-surface ring-1 ring-border shadow-md transition-all group-hover:ring-accent/30 group-active:ring-accent/30 group-hover:shadow-lg group-active:shadow-lg">
        {item.image ? (
          <img src={item.image} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 group-active:scale-105" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted">
            <User className="h-8 w-8 opacity-40" />
          </div>
        )}
      </div>
      <p className="mt-2 truncate text-sm font-medium tracking-tight transition-colors group-hover:text-accent group-active:text-accent w-full">{item.name}</p>
      {item.subtitle && <p className="truncate text-xs text-muted w-full">{item.subtitle}</p>}
    </EntityLink>
  );
}

function ReleaseCard({ item }: { item: CollectionItem }) {
  return (
    <EntityLink
      artist={item.subtitle?.split(" · ")[0] ?? ""}
      release={item.name}
      type="release"
      className="group/sleeve flex flex-col shrink-0 w-[160px] text-left"
    >
      <div className="relative aspect-square pr-3">
        <div
          className="absolute top-0 left-2 h-full w-full rounded-full shadow-xl transition-all duration-500 ease-out group-hover/sleeve:left-[35%] group-active/sleeve:left-[35%]"
          style={{
            background: `
              radial-gradient(circle at center, transparent 28%, #1a1a1d 28.5%, transparent 29%, transparent 36%, #1a1a1d 36.5%, transparent 37%,
              transparent 48%, #1a1a1d 48.5%, transparent 49%, transparent 62%, #1a1a1d 62.5%, transparent 63%,
              transparent 78%, #1a1a1d 78.5%, transparent 79%, transparent 93%, #1a1a1d 93.5%, transparent 94%),
              radial-gradient(circle at center, #111113 27%, #0d0d0f 100%)
            `,
          }}
        >
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="h-[38%] w-[38%] rounded-full overflow-hidden ring-2 ring-white/10 shadow-inner">
              {item.image ? (
                <img src={item.image} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-surface">
                  <Music className="h-4 w-4 text-muted" />
                </div>
              )}
            </div>
          </div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-background ring-1 ring-white/20" />
        </div>
        <div className="relative h-full w-full rounded-lg overflow-hidden ring-1 ring-border shadow-xl z-10">
          {item.image ? (
            <img src={item.image} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-surface text-muted">
              <Music className="h-8 w-8 opacity-40" />
            </div>
          )}
        </div>
      </div>
      <p className="mt-2 truncate text-sm font-medium tracking-tight transition-colors group-hover/sleeve:text-accent group-active/sleeve:text-accent">{item.name}</p>
      {item.subtitle && <p className="truncate text-xs text-muted">{item.subtitle}</p>}
    </EntityLink>
  );
}

function PlaylistCard({ item }: { item: CollectionItem }) {
  const tint = useImageColor(item.image);
  return (
    <Link
      href={`/playlist/${item.id}`}
      className="group flex flex-col shrink-0 w-[220px] text-left"
    >
      <div
        className="relative overflow-hidden rounded-lg transition-all duration-300 group-hover:shadow-xl"
        style={{
          aspectRatio: "1.6 / 1",
          background: "linear-gradient(180deg, #1c1c20 0%, #141418 50%, #1a1710 100%)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06), inset 0 -1px 0 rgba(0,0,0,0.4), 0 2px 12px rgba(0,0,0,0.5)",
          border: "1px solid rgba(255,255,255,0.05)",
        }}
      >
        <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: `repeating-linear-gradient(45deg, transparent 0px, transparent 2px, rgba(255,255,255,0.012) 2px, rgba(255,255,255,0.012) 3px), repeating-linear-gradient(-45deg, transparent 0px, transparent 2px, rgba(255,255,255,0.012) 2px, rgba(255,255,255,0.012) 3px)`, backgroundSize: "6px 6px" }} />
        {[{ top: "5%", left: "5%" }, { top: "5%", right: "5%" }, { bottom: "5%", left: "5%" }, { bottom: "5%", right: "5%" }].map((pos, i) => (
          <div key={i} className="absolute h-[4%] w-[2.5%] rounded-full z-10" style={{ ...pos, background: "radial-gradient(circle, #0d0d0d 30%, #2a2a2e 60%, #1a1a1e 100%)", boxShadow: "inset 0 1px 2px rgba(0,0,0,0.9), 0 0.5px 0 rgba(255,255,255,0.08)" }}>
            <div className="absolute top-1/2 left-[22%] right-[22%] h-px bg-[#333] -translate-y-1/2" />
            <div className="absolute left-1/2 top-[22%] bottom-[22%] w-px bg-[#333] -translate-x-1/2" />
          </div>
        ))}
        <div
          className="absolute z-10 overflow-hidden"
          style={{
            top: "6%", left: "10%", right: "10%", height: "30%",
            borderRadius: "3px",
            background: tint
              ? `linear-gradient(135deg, rgba(${tint}, 0.95) 0%, rgba(${tint}, 0.8) 50%, rgba(${tint}, 0.9) 100%)`
              : "linear-gradient(135deg, #6b4c9a 0%, #8b5fbf 50%, #6b4c9a 100%)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -1px 0 rgba(0,0,0,0.2), 0 1px 4px rgba(0,0,0,0.3)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: "repeating-linear-gradient(0deg, transparent 0px, transparent 2px, rgba(255,255,255,0.03) 2px, rgba(255,255,255,0.03) 3px)", backgroundSize: "100% 3px" }} />
          <div className="absolute inset-0 flex items-center px-[4%] gap-[3%]">
            <div className="shrink-0 overflow-hidden" style={{ width: "24%", height: "78%", borderRadius: "2px", border: "1px solid rgba(255,255,255,0.12)", boxShadow: "0 1px 3px rgba(0,0,0,0.4)" }}>
              {item.image ? (
                <img src={item.image} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full bg-black/30 flex items-center justify-center">
                  <ListMusic className="h-3 w-3 text-white/40" />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[9px] font-bold text-white/90 truncate leading-tight drop-shadow-sm">{item.name}</p>
              {item.subtitle && <p className="text-[7px] text-white/60 truncate mt-0.5">{item.subtitle}</p>}
            </div>
          </div>
        </div>
        <div
          className="absolute overflow-hidden"
          style={{
            top: "40%", left: "14%", right: "14%", height: "34%",
            borderRadius: "4px",
            background: "linear-gradient(180deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.03) 50%, rgba(255,255,255,0.05) 100%)",
            boxShadow: "inset 0 1px 4px rgba(0,0,0,0.6), inset 0 -0.5px 0 rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          <div className="absolute rounded-full transition-transform duration-700 group-hover:rotate-[120deg] group-active:rotate-[120deg]" style={{ top: "8%", left: "5%", width: "40%", height: "84%" }}>
            <div className="absolute inset-[8%] rounded-full" style={{ background: "radial-gradient(circle, transparent 32%, #2a1a0a 33%, #3d2810 55%, #2a1a0a 56%, transparent 57%)", opacity: 0.7 }} />
            <div className="absolute inset-[24%] rounded-full" style={{ background: "radial-gradient(circle, #0a0a0a 20%, #1a1a1e 22%, #252528 45%, #1a1a1e 65%, #252528 85%, #1a1a1e 100%)", boxShadow: "0 0 4px rgba(0,0,0,0.5)" }}>
              <div className="absolute inset-[14%] rounded-full" style={{ background: "conic-gradient(from 0deg, transparent 0deg, #3a3a3e 3deg, transparent 6deg, transparent 57deg, #3a3a3e 60deg, transparent 63deg, transparent 117deg, #3a3a3e 120deg, transparent 123deg, transparent 177deg, #3a3a3e 180deg, transparent 183deg, transparent 237deg, #3a3a3e 240deg, transparent 243deg, transparent 297deg, #3a3a3e 300deg, transparent 303deg, transparent 360deg)" }} />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[16%] w-[16%] rounded-full bg-[#0a0a0a] ring-1 ring-white/[0.06]" />
            </div>
          </div>
          <div className="absolute rounded-full transition-transform duration-700 group-hover:-rotate-[120deg] group-active:-rotate-[120deg]" style={{ top: "8%", right: "5%", width: "40%", height: "84%" }}>
            <div className="absolute inset-[8%] rounded-full" style={{ background: "radial-gradient(circle, transparent 32%, #2a1a0a 33%, #3d2810 55%, #2a1a0a 56%, transparent 57%)", opacity: 0.7 }} />
            <div className="absolute inset-[24%] rounded-full" style={{ background: "radial-gradient(circle, #0a0a0a 20%, #1a1a1e 22%, #252528 45%, #1a1a1e 65%, #252528 85%, #1a1a1e 100%)", boxShadow: "0 0 4px rgba(0,0,0,0.5)" }}>
              <div className="absolute inset-[14%] rounded-full" style={{ background: "conic-gradient(from 0deg, transparent 0deg, #3a3a3e 3deg, transparent 6deg, transparent 57deg, #3a3a3e 60deg, transparent 63deg, transparent 117deg, #3a3a3e 120deg, transparent 123deg, transparent 177deg, #3a3a3e 180deg, transparent 183deg, transparent 237deg, #3a3a3e 240deg, transparent 243deg, transparent 297deg, #3a3a3e 300deg, transparent 303deg, transparent 360deg)" }} />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[16%] w-[16%] rounded-full bg-[#0a0a0a] ring-1 ring-white/[0.06]" />
            </div>
          </div>
        </div>
        <div className="absolute bottom-[8%] left-[25%] right-[25%] h-[6%]" style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.03) 20%, rgba(255,255,255,0.03) 80%, transparent)", borderRadius: "1px" }} />
      </div>
      <p className="mt-2 truncate text-sm font-medium tracking-tight transition-colors group-hover:text-accent group-active:text-accent">{item.name}</p>
      {item.subtitle && <p className="truncate text-xs text-muted">{item.subtitle}</p>}
    </Link>
  );
}

function UserCard({ item }: { item: CollectionItem }) {
  return (
    <Link
      href={`/user/${item.id}`}
      className="group flex flex-col items-center shrink-0 w-[120px] text-center"
    >
      <div className="relative flex flex-col items-center">
        <div
          className="relative w-[108px] rounded-xl overflow-hidden transition-all duration-300 group-hover:shadow-purple-500/25 group-active:shadow-purple-500/25"
          style={{
            background: "linear-gradient(170deg, #1e1726 0%, #15121c 50%, #1a1424 100%)",
            boxShadow: "0 0 0 1px rgba(168,85,247,0.15), 0 4px 16px rgba(0,0,0,0.5)",
            border: "1px solid rgba(168,85,247,0.1)",
          }}
        >
          <div className="h-5 w-full flex items-center justify-center" style={{ background: "linear-gradient(135deg, rgba(168,85,247,0.3) 0%, rgba(139,92,246,0.2) 100%)" }}>
            <p className="text-[7px] font-bold uppercase tracking-[0.15em] text-purple-300/70">qr8ed</p>
          </div>
          <div className="flex justify-center mt-2.5 mb-2">
            <div className="h-[56px] w-[56px] overflow-hidden rounded-lg" style={{ boxShadow: "0 2px 8px rgba(0,0,0,0.4), inset 0 0 0 1px rgba(255,255,255,0.06)" }}>
              {item.image ? (
                <img src={item.image} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110 group-active:scale-110" referrerPolicy="no-referrer" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-purple-950/50">
                  <User className="h-6 w-6 text-purple-400/50" />
                </div>
              )}
            </div>
          </div>
          <div className="px-2 pb-2.5 text-center">
            <p className="truncate text-[11px] font-semibold text-foreground/90 transition-colors group-hover:text-purple-300 group-active:text-purple-300">{item.name}</p>
            {item.subtitle && <p className="truncate text-[9px] text-muted mt-0.5">{item.subtitle}</p>}
          </div>
          <div className="h-4 mx-3 mb-2 rounded-sm flex items-center justify-center gap-px overflow-hidden opacity-30">
            {Array.from({ length: 18 }).map((_, i) => (
              <div key={i} className="h-full bg-purple-400/60" style={{ width: i % 3 === 0 ? "2px" : "1px" }} />
            ))}
          </div>
        </div>
      </div>
    </Link>
  );
}

function InternalCollectionCard({ item }: { item: CollectionItem }) {
  const thumbs = (item.extra?.thumbs as string[] | undefined) ?? [];
  const count = (item.extra?.count as number | undefined) ?? 0;
  return (
    <Link
      href={`/discover#${item.id}`}
      className="group flex flex-col shrink-0 w-[150px] text-left"
    >
      <div
        className="relative aspect-square rounded-xl overflow-hidden transition-all duration-300 group-hover:shadow-xl group-active:shadow-xl"
        style={{
          background: "linear-gradient(145deg, #1a1424 0%, #12101a 40%, #1a1424 100%)",
          boxShadow: "inset 0 1px 0 rgba(168,85,247,0.08), inset 0 -1px 0 rgba(0,0,0,0.4), 0 2px 12px rgba(0,0,0,0.5)",
          border: "1px solid rgba(168,85,247,0.12)",
        }}
      >
        <div className="absolute inset-0 rounded-xl" style={{ background: "linear-gradient(180deg, rgba(168,85,247,0.06) 0%, transparent 40%)" }} />
        <div className="absolute top-[10%] left-[10%] right-[10%] bottom-[10%] grid grid-cols-2 grid-rows-2 gap-[6%] z-10">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-lg overflow-hidden transition-transform duration-300 group-hover:scale-[1.03] group-active:scale-[1.03]"
              style={{
                boxShadow: "0 2px 8px rgba(0,0,0,0.5), inset 0 0.5px 0 rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.06)",
              }}
            >
              {thumbs[i] ? (
                <img src={thumbs[i]} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full bg-purple-950/40 flex items-center justify-center">
                  <Music className="h-3 w-3 text-purple-400/30" />
                </div>
              )}
            </div>
          ))}
        </div>
        <div
          className="absolute bottom-0 left-0 right-0 h-[35%] z-20 pointer-events-none"
          style={{ background: "linear-gradient(to top, rgba(10,8,16,0.9) 0%, transparent 100%)" }}
        />
        <div className="absolute bottom-[6%] left-[10%] right-[10%] z-20">
          <p className="text-[10px] font-medium text-purple-300/80">{count} {count === 1 ? "item" : "items"}</p>
        </div>
      </div>
      <p className="mt-2 truncate text-sm font-medium tracking-tight transition-colors group-hover:text-purple-400 group-active:text-purple-400">{item.name}</p>
      {item.subtitle && <p className="truncate text-xs text-muted">{item.subtitle}</p>}
    </Link>
  );
}

function ItemCard({ item }: { item: CollectionItem }) {
  switch (item.type) {
    case "track": return <TrackCard item={item} />;
    case "artist": return <ArtistCard item={item} />;
    case "release": return <ReleaseCard item={item} />;
    case "playlist": return <PlaylistCard item={item} />;
    case "user": return <UserCard item={item} />;
    case "collection": return <InternalCollectionCard item={item} />;
    default: return null;
  }
}

function CollectionThumb({ items }: { items: CollectionItem[] }) {
  const thumbs = items.slice(0, 4).map((it) => it.image).filter(Boolean) as string[];
  return (
    <div
      className="w-[100px] h-[100px] shrink-0 rounded-xl overflow-hidden relative"
      style={{
        background: "linear-gradient(145deg, #1a1424 0%, #12101a 40%, #1a1424 100%)",
        border: "1px solid rgba(168,85,247,0.12)",
      }}
    >
      <div className="absolute inset-[8%] grid grid-cols-2 grid-rows-2 gap-[5%] z-10">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-md overflow-hidden"
            style={{
              boxShadow: "0 1px 4px rgba(0,0,0,0.5)",
              border: "1px solid rgba(255,255,255,0.06)",
            }}
          >
            {thumbs[i] ? (
              <img src={thumbs[i]} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="h-full w-full bg-purple-950/40 flex items-center justify-center">
                <Music className="h-2.5 w-2.5 text-purple-400/30" />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function CollectionRow({ title, description, items, collectionKey, hidden, onToggleHidden, dragHandleProps }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const isEmpty = items.length === 0;

  const scroll = (dir: "left" | "right") => {
    if (!scrollRef.current) return;
    const amount = scrollRef.current.clientWidth * 0.7;
    scrollRef.current.scrollBy({ left: dir === "left" ? -amount : amount, behavior: "smooth" });
  };

  return (
    <div
      className={`flex gap-4 items-start transition-all duration-300 ${hidden ? "opacity-40 grayscale" : ""} ${isEmpty && !hidden ? "opacity-50" : ""}`}
      {...(dragHandleProps ? {
        onDragOver: dragHandleProps.onDragOver,
        onDrop: dragHandleProps.onDrop,
      } : {})}
    >
      {/* Drag handle */}
      <div
        className="shrink-0 flex items-center pt-8 cursor-grab active:cursor-grabbing text-muted/30 hover:text-muted/60 transition-colors"
        {...(dragHandleProps ? {
          draggable: dragHandleProps.draggable,
          onDragStart: dragHandleProps.onDragStart,
          onDragEnd: dragHandleProps.onDragEnd,
        } : {})}
      >
        <GripVertical className="h-4 w-4" />
      </div>

      {/* Collection thumbnail */}
      <CollectionThumb items={items} />

      {/* Content area */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="min-w-0">
              <h3 className="text-sm font-bold tracking-tight truncate">{title}</h3>
              <p className="text-xs text-muted mt-0.5 truncate">{description}</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[10px] text-muted/60 tabular-nums">{items.length} {items.length === 1 ? "item" : "items"}</span>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {collectionKey && !hidden && items.length > 0 && (
              <Link
                href={`/discover/snippets/${encodeURIComponent(collectionKey)}`}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-accent ring-1 ring-accent/30 hover:bg-accent/10 active:bg-accent/10 transition-colors press"
              >
                <Headphones className="h-3 w-3" />
                Listen
              </Link>
            )}
            <button
              onClick={onToggleHidden}
              className={`p-1.5 rounded-lg transition-all ${hidden ? "text-purple-400 hover:bg-purple-500/10" : "text-muted hover:text-foreground hover:bg-surface-hover"} press`}
              title={hidden ? "Show collection" : "Hide collection"}
            >
              {hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
            {!hidden && items.length > 0 && (
              <>
                <button
                  onClick={() => scroll("left")}
                  className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-surface-hover active:text-foreground active:bg-surface-hover transition-colors press"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => scroll("right")}
                  className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-surface-hover active:text-foreground active:bg-surface-hover transition-colors press"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {!hidden && items.length > 0 && (
          <div
            ref={scrollRef}
            className="flex gap-4 overflow-x-auto scrollbar-hide pb-2"
            style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
          >
            {items.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        )}

        {!hidden && items.length === 0 && (
          <div className="flex items-center justify-center py-6 text-muted text-xs">
            No data yet
          </div>
        )}
      </div>
    </div>
  );
}
