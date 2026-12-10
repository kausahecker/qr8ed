"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Plus, Music, X, ChevronLeft, Users } from "lucide-react";
import AppShell from "@/components/app-shell";

type SavedPlaylist = { id: string; spotifyId?: string; youtubeId?: string; source?: string; name: string; image?: string; tracks: number; owner: string; ownerId?: string | null };
type SavedItem = { id: string; type: string; entityId: string; name: string; artist?: string; image?: string; slug: string };
type ModalMode = null | "choose" | "import" | "create";
type BoothView = null | "cassettes" | "vinyl" | "records" | "folders";

function extractSpotifyPlaylistId(input: string): string | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/open\.spotify\.com\/playlist\/([a-zA-Z0-9]+)/);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9]{22}$/.test(trimmed)) return trimmed;
  return null;
}

function extractYouTubePlaylistId(input: string): string | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/[?&]list=([a-zA-Z0-9_-]+)/);
  if (urlMatch) return urlMatch[1];
  if (/^[A-Z][A-Za-z0-9_-]{10,}$/.test(trimmed)) return trimmed;
  return null;
}

function detectImportSource(input: string): { source: "spotify" | "youtube" | null; id: string | null } {
  const spotifyId = extractSpotifyPlaylistId(input);
  if (spotifyId) return { source: "spotify", id: spotifyId };
  const youtubeId = extractYouTubePlaylistId(input);
  if (youtubeId) return { source: "youtube", id: youtubeId };
  return { source: null, id: null };
}

function isOwnPlaylist(p: SavedPlaylist, userId: string): boolean {
  if (!p.ownerId) return true;
  return p.ownerId === userId;
}

/* ─── Shared: dark green striped wallpaper + corner ambient occlusion ─── */

function CompartmentBack() {
  return (
    <>
      {/* Dark green striped wallpaper */}
      <div className="absolute inset-0" style={{
        background: "linear-gradient(180deg, #1a2614 0%, #182312 50%, #141e10 100%)",
      }} />
      <div className="absolute inset-0 opacity-30" style={{
        backgroundImage: "repeating-linear-gradient(90deg, rgba(0,0,0,0.25) 0px, rgba(0,0,0,0.25) 1px, transparent 1px, transparent 6px)",
        backgroundSize: "6px 100%",
      }} />
      {/* Corner ambient occlusion shadows */}
      <div className="absolute inset-0 pointer-events-none" style={{
        boxShadow: "inset 0 8px 20px rgba(0,0,0,0.6), inset 0 -4px 12px rgba(0,0,0,0.3), inset 8px 0 16px rgba(0,0,0,0.4), inset -8px 0 16px rgba(0,0,0,0.4)",
      }} />
      {/* Warm top spotlight */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[90%] h-[50%] pointer-events-none" style={{
        background: "radial-gradient(ellipse 70% 60% at 50% 0%, rgba(255,200,100,0.07), transparent 70%)",
      }} />
    </>
  );
}

/* ─── Realistic wood shelf plank (horizontal) ─── */

function WoodShelf() {
  return (
    <div className="relative w-full" style={{ height: 14 }}>
      {/* Main wood body */}
      <div className="absolute inset-0 rounded-[1px]" style={{
        background: "linear-gradient(180deg, #A07828 0%, #8B6820 15%, #7A5A18 40%, #6B4E14 70%, #5C4210 100%)",
        boxShadow: "0 3px 8px rgba(0,0,0,0.5), 0 1px 2px rgba(0,0,0,0.3)",
      }} />
      {/* Top edge highlight */}
      <div className="absolute top-0 left-0 right-0 h-[2px] rounded-t-[1px]" style={{
        background: "linear-gradient(90deg, rgba(200,160,80,0.3), rgba(220,180,100,0.5) 50%, rgba(200,160,80,0.3))",
      }} />
      {/* Bottom edge shadow */}
      <div className="absolute bottom-0 left-0 right-0 h-[2px]" style={{
        background: "linear-gradient(90deg, rgba(0,0,0,0.3), rgba(0,0,0,0.15) 50%, rgba(0,0,0,0.3))",
      }} />
      {/* Wood grain lines */}
      <div className="absolute inset-0 opacity-[0.12]" style={{
        backgroundImage: "repeating-linear-gradient(180deg, transparent 0px, transparent 2px, rgba(0,0,0,0.3) 2px, rgba(0,0,0,0.3) 3px, transparent 3px, transparent 5px)",
      }} />
    </div>
  );
}

/* ─── Cabinet Compartment Components ─── */

function CassetteCompartment({ count, onClick }: { count: number; onClick: () => void }) {
  const tapeColors = [
    { body: "#C23B6B", label: "#E8A0B8", reel: "#2a1520" },
    { body: "#8B4F3E", label: "#D4A88A", reel: "#2a1a14" },
    { body: "#3E5F8B", label: "#8AAED4", reel: "#14202a" },
    { body: "#6B8B3E", label: "#A8D48A", reel: "#1a2a14" },
  ];
  return (
    <button onClick={onClick} className="group relative w-full h-full cursor-pointer overflow-hidden">
      <CompartmentBack />
      <div className="relative z-10 flex flex-col h-full p-3 sm:p-5">
        {/* Cassette tapes sitting on the shelf bottom */}
        <div className="flex-1 flex flex-col justify-end gap-2 items-center">
          {Array.from({ length: Math.min(Math.max(Math.ceil(count / 3), 1), 4) }).map((_, i) => {
            const c = tapeColors[i % tapeColors.length];
            const filled = i < Math.ceil(count / 3);
            if (!filled && count > 0) return null;
            return (
              <div key={i} className="relative w-[80%] max-w-[160px]" style={{ height: 32 }}>
                {/* Tape body */}
                <div className="absolute inset-0 rounded-[3px]" style={{
                  background: count === 0 ? "#1a1510" : `linear-gradient(180deg, ${c.body} 0%, ${c.body}cc 100%)`,
                  boxShadow: count === 0 ? "none" : `0 2px 4px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.15), inset 0 -1px 0 rgba(0,0,0,0.3)`,
                }} />
                {count > 0 && (
                  <>
                    {/* Label area */}
                    <div className="absolute top-[4px] left-[12%] right-[12%] h-[14px] rounded-[2px]" style={{
                      background: `linear-gradient(180deg, ${c.label} 0%, ${c.label}bb 100%)`,
                      boxShadow: "inset 0 1px 0 rgba(255,255,255,0.3), inset 0 -1px 0 rgba(0,0,0,0.1)",
                    }}>
                      {/* Label text lines */}
                      <div className="flex flex-col justify-center h-full px-2 gap-[2px]">
                        <div className="h-[1.5px] w-[60%] bg-black/20 rounded-full" />
                        <div className="h-[1.5px] w-[40%] bg-black/15 rounded-full" />
                      </div>
                    </div>
                    {/* Reel windows */}
                    <div className="absolute bottom-[3px] left-[18%] h-[10px] w-[10px] rounded-full" style={{
                      background: `radial-gradient(circle, ${c.reel} 40%, rgba(0,0,0,0.6) 100%)`,
                      boxShadow: "inset 0 1px 2px rgba(0,0,0,0.5)",
                    }}>
                      <div className="absolute inset-[3px] rounded-full border border-white/10" />
                    </div>
                    <div className="absolute bottom-[3px] right-[18%] h-[10px] w-[10px] rounded-full" style={{
                      background: `radial-gradient(circle, ${c.reel} 40%, rgba(0,0,0,0.6) 100%)`,
                      boxShadow: "inset 0 1px 2px rgba(0,0,0,0.5)",
                    }}>
                      <div className="absolute inset-[3px] rounded-full border border-white/10" />
                    </div>
                    {/* Screw holes */}
                    <div className="absolute top-[4px] left-[4px] h-[3px] w-[3px] rounded-full bg-black/40" />
                    <div className="absolute top-[4px] right-[4px] h-[3px] w-[3px] rounded-full bg-black/40" />
                  </>
                )}
              </div>
            );
          })}
        </div>

        {/* Brass label plate */}
        <div className="relative mx-auto mt-2 px-4 py-1 rounded-[2px]" style={{
          background: "linear-gradient(180deg, #C4A45A 0%, #A08040 50%, #8B7030 100%)",
          boxShadow: "0 1px 3px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,230,150,0.4)",
        }}>
          <p className="text-[9px] font-bold text-[#2a2010] tracking-[0.15em] uppercase text-center">Playlists</p>
          <div className="absolute top-1 left-1 h-[2px] w-[2px] rounded-full bg-[#2a2010]/30" />
          <div className="absolute top-1 right-1 h-[2px] w-[2px] rounded-full bg-[#2a2010]/30" />
        </div>
        <p className="text-[9px] text-[#C4A45A]/30 text-center mt-0.5">{count}</p>
      </div>
      <div className="absolute inset-0 bg-amber-200/0 group-hover:bg-amber-200/[0.03] transition-colors pointer-events-none z-20" />
    </button>
  );
}

function VinylCompartment({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group relative w-full h-full cursor-pointer overflow-hidden">
      <CompartmentBack />
      <div className="relative z-10 flex flex-col h-full p-3 sm:p-5">
        <div className="flex-1 flex items-center justify-center">
          {count === 0 ? (
            <div className="opacity-10">
              <svg className="h-16 w-16" viewBox="0 0 100 100" fill="none">
                <circle cx="50" cy="50" r="45" stroke="#C4A45A" strokeWidth="1" />
                <circle cx="50" cy="50" r="30" stroke="#C4A45A" strokeWidth="0.5" />
                <circle cx="50" cy="50" r="15" stroke="#C4A45A" strokeWidth="0.5" />
                <circle cx="50" cy="50" r="5" fill="#C4A45A" fillOpacity="0.2" />
              </svg>
            </div>
          ) : (
            <div className="relative flex items-end justify-center gap-1">
              {/* Vinyl records leaning against each other like in a crate */}
              {Array.from({ length: Math.min(count, 5) }).map((_, i) => {
                const size = [72, 68, 64, 60, 56][i];
                const tilt = [-8, -3, 2, 6, 10][i];
                const colors = ["#8B2252", "#2E4B8B", "#4B8B2E", "#8B6B2E", "#6B2E8B"];
                return (
                  <div key={i} className="relative" style={{
                    width: size, height: size,
                    transform: `rotate(${tilt}deg)`,
                    marginLeft: i > 0 ? -size * 0.55 : 0,
                    zIndex: 5 - i,
                  }}>
                    {/* Record sleeve */}
                    <div className="absolute inset-0 rounded-[2px]" style={{
                      background: `linear-gradient(135deg, ${colors[i]}90 0%, ${colors[i]}60 100%)`,
                      boxShadow: "2px 2px 6px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(255,255,255,0.08)",
                    }} />
                    {/* Vinyl peeking out */}
                    <div className="absolute rounded-full" style={{
                      width: size * 0.6, height: size * 0.6,
                      top: size * 0.1, right: -size * 0.08,
                      background: `radial-gradient(circle, #0a0a0a 25%, #1a1a1a 45%, #111 60%, #0a0a0a 100%)`,
                      boxShadow: "1px 1px 4px rgba(0,0,0,0.6)",
                    }}>
                      {/* Grooves */}
                      <div className="absolute inset-[20%] rounded-full border border-white/[0.03]" />
                      <div className="absolute inset-[35%] rounded-full border border-white/[0.03]" />
                      {/* Center hole */}
                      <div className="absolute inset-[42%] rounded-full bg-[#C4A45A]/10" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="relative mx-auto mt-2 px-4 py-1 rounded-[2px]" style={{
          background: "linear-gradient(180deg, #C4A45A 0%, #A08040 50%, #8B7030 100%)",
          boxShadow: "0 1px 3px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,230,150,0.4)",
        }}>
          <p className="text-[9px] font-bold text-[#2a2010] tracking-[0.15em] uppercase text-center">Tracks</p>
          <div className="absolute top-1 left-1 h-[2px] w-[2px] rounded-full bg-[#2a2010]/30" />
          <div className="absolute top-1 right-1 h-[2px] w-[2px] rounded-full bg-[#2a2010]/30" />
        </div>
        <p className="text-[9px] text-[#C4A45A]/30 text-center mt-0.5">{count}</p>
      </div>
      <div className="absolute inset-0 bg-amber-200/0 group-hover:bg-amber-200/[0.03] transition-colors pointer-events-none z-20" />
    </button>
  );
}

function AlbumCompartment({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group relative w-full h-full cursor-pointer overflow-hidden">
      <CompartmentBack />
      <div className="relative z-10 flex flex-col h-full p-3 sm:p-5">
        <div className="flex-1 flex items-end justify-center pb-1">
          {count === 0 ? (
            <div className="opacity-10 pb-4">
              <svg className="h-14 w-14" viewBox="0 0 100 100" fill="none">
                <rect x="10" y="5" width="30" height="90" rx="2" stroke="#C4A45A" strokeWidth="1" />
                <rect x="45" y="10" width="30" height="85" rx="2" stroke="#C4A45A" strokeWidth="0.5" />
              </svg>
            </div>
          ) : (
            <div className="flex items-end gap-[2px]">
              {/* Books / album sleeves standing upright */}
              {Array.from({ length: Math.min(count, 9) }).map((_, i) => {
                const heights = [85, 78, 90, 72, 82, 76, 88, 74, 80];
                const colors = [
                  "linear-gradient(90deg, #8B2252 0%, #A03068 50%, #8B2252 100%)",
                  "linear-gradient(90deg, #2E4B6B 0%, #3E5F8B 50%, #2E4B6B 100%)",
                  "linear-gradient(90deg, #6B3A2E 0%, #8B5040 50%, #6B3A2E 100%)",
                  "linear-gradient(90deg, #4B6B2E 0%, #5F8B3E 50%, #4B6B2E 100%)",
                  "linear-gradient(90deg, #6B2E6B 0%, #8B3E8B 50%, #6B2E6B 100%)",
                  "linear-gradient(90deg, #8B6B2E 0%, #A88540 50%, #8B6B2E 100%)",
                  "linear-gradient(90deg, #2E6B6B 0%, #3E8B8B 50%, #2E6B6B 100%)",
                  "linear-gradient(90deg, #6B6B2E 0%, #8B8B3E 50%, #6B6B2E 100%)",
                  "linear-gradient(90deg, #5A2E6B 0%, #7A3E8B 50%, #5A2E6B 100%)",
                ];
                return (
                  <div key={i} className="relative" style={{
                    width: 14, height: `${heights[i]}%`, minHeight: 40, maxHeight: 80,
                  }}>
                    {/* Spine */}
                    <div className="absolute inset-0 rounded-t-[1px]" style={{
                      background: colors[i],
                      boxShadow: "1px 0 2px rgba(0,0,0,0.3), inset 1px 0 0 rgba(255,255,255,0.1), inset -1px 0 0 rgba(0,0,0,0.2)",
                    }} />
                    {/* Spine title line */}
                    <div className="absolute left-1/2 -translate-x-1/2 top-[15%] bottom-[15%] w-[2px] rounded-full bg-white/10" />
                    {/* Top/bottom bands */}
                    <div className="absolute top-0 left-0 right-0 h-[3px] bg-black/20 rounded-t-[1px]" />
                    <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-black/15" />
                  </div>
                );
              })}
              {/* Bookend */}
              {count > 0 && (
                <div className="relative ml-1" style={{ width: 6, height: 50 }}>
                  <div className="absolute inset-0 rounded-[1px]" style={{
                    background: "linear-gradient(90deg, #5A4A20 0%, #4A3A18 100%)",
                    boxShadow: "1px 1px 3px rgba(0,0,0,0.4)",
                  }} />
                  <div className="absolute bottom-0 left-0 right-0 h-3 bg-gradient-to-t from-[#4A3A18] to-transparent" style={{ width: 16, marginLeft: -5 }} />
                </div>
              )}
            </div>
          )}
        </div>
        {/* Inner shelf board */}
        <WoodShelf />

        <div className="relative mx-auto mt-2 px-4 py-1 rounded-[2px]" style={{
          background: "linear-gradient(180deg, #C4A45A 0%, #A08040 50%, #8B7030 100%)",
          boxShadow: "0 1px 3px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,230,150,0.4)",
        }}>
          <p className="text-[9px] font-bold text-[#2a2010] tracking-[0.15em] uppercase text-center">Albums</p>
          <div className="absolute top-1 left-1 h-[2px] w-[2px] rounded-full bg-[#2a2010]/30" />
          <div className="absolute top-1 right-1 h-[2px] w-[2px] rounded-full bg-[#2a2010]/30" />
        </div>
        <p className="text-[9px] text-[#C4A45A]/30 text-center mt-0.5">{count}</p>
      </div>
      <div className="absolute inset-0 bg-amber-200/0 group-hover:bg-amber-200/[0.03] transition-colors pointer-events-none z-20" />
    </button>
  );
}

function ArtistCompartment({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group relative w-full h-full cursor-pointer overflow-hidden">
      <CompartmentBack />
      <div className="relative z-10 flex flex-col h-full p-3 sm:p-5">
        <div className="flex-1 flex items-end justify-center pb-1">
          {count === 0 ? (
            <div className="opacity-10 pb-4">
              <svg className="h-14 w-14" viewBox="0 0 100 100" fill="none">
                <rect x="15" y="20" width="70" height="55" rx="3" stroke="#C4A45A" strokeWidth="1" />
                <rect x="30" y="10" width="40" height="12" rx="2" stroke="#C4A45A" strokeWidth="0.5" />
              </svg>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1">
              {/* Manila folder stack */}
              {Array.from({ length: Math.min(Math.ceil(count / 2), 3) }).map((_, i) => {
                const folderColors = ["#C4A45A", "#B89840", "#A88830"];
                return (
                  <div key={i} className="relative" style={{
                    width: 100, height: 28,
                    transform: `translateX(${(i - 1) * 4}px)`,
                  }}>
                    {/* Folder tab */}
                    <div className="absolute -top-[8px] left-[15%] w-[35%] h-[10px] rounded-t-[3px]" style={{
                      background: `linear-gradient(180deg, ${folderColors[i]}ee 0%, ${folderColors[i]}cc 100%)`,
                      boxShadow: "0 -1px 2px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.15)",
                    }} />
                    {/* Folder body */}
                    <div className="absolute inset-0 rounded-[2px] rounded-tl-none" style={{
                      background: `linear-gradient(180deg, ${folderColors[i]}dd 0%, ${folderColors[i]}bb 50%, ${folderColors[i]}99 100%)`,
                      boxShadow: "0 2px 4px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -1px 0 rgba(0,0,0,0.15)",
                    }}>
                      {/* Label line */}
                      <div className="absolute top-[8px] left-[10px] right-[10px] h-[2px] bg-black/10 rounded-full" />
                      <div className="absolute top-[13px] left-[10px] w-[40%] h-[1.5px] bg-black/8 rounded-full" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <WoodShelf />

        <div className="relative mx-auto mt-2 px-4 py-1 rounded-[2px]" style={{
          background: "linear-gradient(180deg, #C4A45A 0%, #A08040 50%, #8B7030 100%)",
          boxShadow: "0 1px 3px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,230,150,0.4)",
        }}>
          <p className="text-[9px] font-bold text-[#2a2010] tracking-[0.15em] uppercase text-center">Artists</p>
          <div className="absolute top-1 left-1 h-[2px] w-[2px] rounded-full bg-[#2a2010]/30" />
          <div className="absolute top-1 right-1 h-[2px] w-[2px] rounded-full bg-[#2a2010]/30" />
        </div>
        <p className="text-[9px] text-[#C4A45A]/30 text-center mt-0.5">{count}</p>
      </div>
      <div className="absolute inset-0 bg-amber-200/0 group-hover:bg-amber-200/[0.03] transition-colors pointer-events-none z-20" />
    </button>
  );
}

/* ─── Overlay Panel for items ─── */

function OverlayPanel({ title, subtitle, onClose, children, action }: {
  title: string; subtitle: string; onClose: () => void; children: React.ReactNode; action?: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div
        className="relative z-50 w-full max-w-3xl max-h-[80vh] mx-4 rounded-2xl bg-surface ring-1 ring-border shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between bg-surface/95 backdrop-blur-md border-b border-border px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-white/90">{title}</h3>
            <p className="text-[10px] text-muted/60 uppercase tracking-widest">{subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            {action}
            <button onClick={onClose} className="rounded-full p-1.5 text-muted/60 hover:text-white hover:bg-surface-hover transition-colors">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto p-5" style={{ maxHeight: "calc(80vh - 72px)" }}>
          {children}
        </div>
      </div>
    </div>
  );
}

/* ─── Item Cards for Overlays ─── */

function PlaylistCard({ p, onRemove, isMine }: { p: SavedPlaylist; onRemove: (id: string) => void; isMine: boolean }) {
  const href = p.youtubeId ? `/playlist/${p.id}?source=youtube` :
    p.spotifyId && !p.spotifyId.startsWith("local_") ? `/playlist/${p.spotifyId}` :
    `/playlist/${p.id}?source=${p.source || "custom"}`;

  return (
    <div className="group relative">
      <Link href={href}>
        <div className="flex items-center gap-3 rounded-xl p-3 transition-all hover:bg-surface-hover ring-1 ring-transparent hover:ring-border">
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-surface ring-1 ring-border">
            {p.image ? (
              <img src={p.image} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-muted/40">
                <Music className="h-5 w-5" />
              </div>
            )}
            {(p.source === "spotify" || p.spotifyId) && (
              <div className="absolute bottom-0.5 right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#1DB954]">
                <svg className="h-2 w-2" viewBox="0 0 24 24" fill="white"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg>
              </div>
            )}
            {(p.source === "youtube" || p.youtubeId) && (
              <div className="absolute bottom-0.5 right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#FF0000]">
                <svg className="h-2 w-2" viewBox="0 0 24 24" fill="white"><path d="M10 15l5.19-3L10 9v6m11.56-7.83c.13.47.22 1.1.28 1.9.07.8.1 1.49.1 2.09L22 12c0 2.19-.16 3.8-.44 4.83-.25.9-.83 1.48-1.73 1.73-.47.13-1.33.22-2.65.28-1.3.07-2.49.1-3.59.1L12 19c-4.19 0-6.8-.16-7.83-.44-.9-.25-1.48-.83-1.73-1.73-.13-.47-.22-1.1-.28-1.9-.07-.8-.1-1.49-.1-2.09L2 12c0-2.19.16-3.8.44-4.83.25-.9.83-1.48 1.73-1.73.47-.13 1.33-.22 2.65-.28 1.3-.07 2.49-.1 3.59-.1L12 5c4.19 0 6.8.16 7.83.44.9.25 1.48.83 1.73 1.73z"/></svg>
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white/90">{p.name}</p>
            <p className="truncate text-xs text-muted/60">
              {isMine ? (p.source === "custom" ? "Custom mix" : p.owner) : `by ${p.owner}`}
              {" · "}{p.tracks} tracks
            </p>
          </div>
          {!isMine && (
            <div className="flex items-center gap-1 rounded-full bg-purple-500/20 px-2 py-0.5 text-[10px] font-medium text-purple-300/80">
              <Users className="h-2.5 w-2.5" />
              Saved
            </div>
          )}
        </div>
      </Link>
      <button
        onClick={() => onRemove(p.id)}
        className="absolute top-2 right-2 rounded-full bg-black/70 backdrop-blur-sm p-1 text-white/60 opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive hover:text-white"
      >
        <X className="h-2.5 w-2.5" />
      </button>
    </div>
  );
}

function TrackCard({ item, onRemove }: { item: SavedItem; onRemove: (item: SavedItem) => void }) {
  return (
    <div className="group relative">
      <Link href={`/track/${item.slug}?track=${encodeURIComponent(item.name)}&artist=${encodeURIComponent(item.artist ?? "")}`}>
        <div className="flex items-center gap-3 rounded-xl p-3 transition-all hover:bg-surface-hover ring-1 ring-transparent hover:ring-border">
          <div className="relative h-12 w-12 shrink-0 rounded-full bg-[#111] ring-1 ring-white/10 overflow-hidden">
            {item.image ? (
              <img src={item.image} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <Music className="h-4 w-4 text-white/40" />
              </div>
            )}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="h-1.5 w-1.5 rounded-full bg-black/60 ring-1 ring-white/10" />
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white/90">{item.name}</p>
            {item.artist && <p className="truncate text-xs text-muted/60">{item.artist}</p>}
          </div>
        </div>
      </Link>
      <button
        onClick={() => onRemove(item)}
        className="absolute top-2 right-2 rounded-full bg-black/70 backdrop-blur-sm p-1 text-white/60 opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive hover:text-white"
      >
        <X className="h-2.5 w-2.5" />
      </button>
    </div>
  );
}

function AlbumCard({ item, onRemove }: { item: SavedItem; onRemove: (item: SavedItem) => void }) {
  return (
    <div className="group relative">
      <Link href={`/album/${item.slug}?album=${encodeURIComponent(item.name)}&artist=${encodeURIComponent(item.artist ?? "")}`}>
        <div className="rounded-xl overflow-hidden ring-1 ring-border transition-all hover:ring-accent/30 hover:shadow-lg hover:shadow-accent/5 hover:-translate-y-0.5">
          <div className="aspect-square bg-surface overflow-hidden">
            {item.image ? (
              <img src={item.image} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-muted/20">
                <svg className="h-10 w-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="3" /></svg>
              </div>
            )}
          </div>
          <div className="bg-surface px-3 py-2.5 border-t border-border">
            <p className="truncate text-xs font-medium text-white/80">{item.name}</p>
            {item.artist && <p className="truncate text-[10px] text-muted/60">{item.artist}</p>}
          </div>
        </div>
      </Link>
      <button
        onClick={() => onRemove(item)}
        className="absolute top-1 right-1 z-20 rounded-full bg-black/70 backdrop-blur-sm p-1 text-white/60 opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive hover:text-white"
      >
        <X className="h-2.5 w-2.5" />
      </button>
    </div>
  );
}

function ArtistCard({ item, onRemove }: { item: SavedItem; onRemove: (item: SavedItem) => void }) {
  return (
    <div className="group relative">
      <Link href={`/artist/${item.slug}?name=${encodeURIComponent(item.name)}`}>
        <div className="rounded-xl overflow-hidden ring-1 ring-border transition-all hover:ring-accent/30 hover:shadow-lg hover:shadow-accent/5 hover:-translate-y-0.5">
          <div className="aspect-square bg-surface overflow-hidden">
            {item.image ? (
              <img src={item.image} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-muted/20">
                <svg className="h-10 w-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 4h5l2 2h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" /></svg>
              </div>
            )}
          </div>
          <div className="bg-surface px-3 py-2.5 border-t border-border">
            <p className="truncate text-xs font-semibold uppercase tracking-wider text-white/80">{item.name}</p>
            <p className="text-[9px] text-muted/40 uppercase tracking-widest mt-0.5">Artist</p>
          </div>
        </div>
      </Link>
      <button
        onClick={() => onRemove(item)}
        className="absolute top-1 right-1 z-20 rounded-full bg-black/70 backdrop-blur-sm p-1 text-white/60 opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive hover:text-white"
      >
        <X className="h-2.5 w-2.5" />
      </button>
    </div>
  );
}

/* ─── Main Page ─── */

export default function LibraryPage() {
  const { data: session } = useSession();
  const [playlists, setPlaylists] = useState<SavedPlaylist[]>([]);
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<ModalMode>(null);
  const [activeView, setActiveView] = useState<BoothView>(null);

  const [importUrl, setImportUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const [createName, setCreateName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/library", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/library/saved", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([libData, savedData]) => {
        setPlaylists(libData.playlists ?? []);
        setSavedItems(savedData.items ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const userId = session?.user?.id ?? "";
  const allPlaylists = [...playlists.filter((p) => isOwnPlaylist(p, userId)), ...playlists.filter((p) => !isOwnPlaylist(p, userId))];
  const savedTracks = savedItems.filter((i) => i.type === "track");
  const savedArtists = savedItems.filter((i) => i.type === "artist");
  const savedAlbums = savedItems.filter((i) => i.type === "album");

  const handleRemoveSaved = async (item: SavedItem) => {
    setSavedItems((prev) => prev.filter((i) => i.id !== item.id));
    await fetch("/api/library/saved", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: item.type, entityId: item.entityId }),
    });
  };

  const closeModal = () => {
    setModal(null);
    setImportUrl("");
    setImportError(null);
    setCreateName("");
    setCreateError(null);
  };

  const handleImport = async () => {
    setImportError(null);
    const { source: importSource, id } = detectImportSource(importUrl);
    if (!importSource || !id) {
      setImportError("Paste a Spotify or YouTube Music playlist URL");
      return;
    }
    if (importSource === "spotify" && playlists.some((p) => p.spotifyId === id)) {
      setImportError("Already in your library");
      return;
    }
    if (importSource === "youtube" && playlists.some((p) => p.youtubeId === id)) {
      setImportError("Already in your library");
      return;
    }
    setImporting(true);
    try {
      const apiUrl = importSource === "youtube"
        ? `/api/youtube/playlists/${id}`
        : `/api/spotify/playlists/${id}`;
      const res = await fetch(apiUrl);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        if (importSource === "youtube" && res.status === 403) {
          setImportError("Sign out and back in to grant YouTube access.");
        } else {
          setImportError(err.error || "Could not find that playlist. Make sure it's public.");
        }
        return;
      }
      const data = await res.json();
      const pl = data.playlist;
      if (!pl) {
        setImportError("Could not find that playlist.");
        return;
      }

      const libraryPayload = importSource === "youtube"
        ? { playlists: [{ youtubeId: pl.id, name: pl.name, image: pl.image, tracks: data.total ?? 0, owner: pl.owner }] }
        : { playlists: [{ spotifyId: pl.id, name: pl.name, image: pl.image, tracks: data.total ?? 0, owner: pl.owner }] };

      await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(libraryPayload),
      });

      const newPlaylist: SavedPlaylist = {
        id: pl.id,
        ...(importSource === "youtube" ? { youtubeId: pl.id } : { spotifyId: pl.id }),
        source: importSource,
        name: pl.name,
        image: pl.image,
        tracks: data.total ?? 0,
        owner: pl.owner,
      };
      setPlaylists([newPlaylist, ...playlists]);
      closeModal();
    } catch {
      setImportError("Something went wrong. Try again.");
    } finally {
      setImporting(false);
    }
  };

  const handleCreate = async () => {
    setCreateError(null);
    const name = createName.trim();
    if (!name) {
      setCreateError("Give your playlist a name");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      const created = data.playlist;
      if (created) {
        setPlaylists([{ id: created.id, source: "custom", name, tracks: 0, owner: "you" }, ...playlists]);
      }
      closeModal();
    } catch {
      setCreateError("Something went wrong. Try again.");
    } finally {
      setCreating(false);
    }
  };

  const handleRemove = async (id: string) => {
    setPlaylists(playlists.filter((p) => p.id !== id));
    await fetch("/api/library", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
  };

  return (
    <AppShell>
      <div className="min-h-screen overflow-hidden" style={{ background: "linear-gradient(180deg, #2a3a20 0%, #1e2a16 40%, #151f10 100%)" }}>
        {/* Felt texture overlay */}
        <div className="fixed inset-0 pointer-events-none opacity-[0.06]" style={{ backgroundImage: "repeating-linear-gradient(45deg, rgba(255,255,255,0.02) 0px, transparent 1px, transparent 3px, rgba(255,255,255,0.01) 4px)" }} />

        {/* Warm overhead light */}
        <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] pointer-events-none" style={{ background: "radial-gradient(ellipse at top, rgba(200, 160, 80, 0.08), transparent 70%)" }} />

        {/* Cabinet header */}
        <div className="relative z-10 pt-10 pb-2 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-[#C4A45A]/90" style={{ textShadow: "0 1px 3px rgba(0,0,0,0.5)" }}>
            The Collection
          </h1>
          <p className="mt-1 text-[11px] text-[#C4A45A]/30 uppercase tracking-[0.3em]">tap a compartment to browse</p>
        </div>

        {/* ═══ THE CABINET ═══ */}
        <div className="relative z-10 flex justify-center px-4 py-6">
          {loading ? (
            <div className="flex justify-center py-32">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#C4A45A]/20 border-t-[#C4A45A]/60" />
            </div>
          ) : (
            <div className="relative w-full max-w-2xl" style={{
              filter: "drop-shadow(0 25px 60px rgba(0,0,0,0.7)) drop-shadow(0 8px 20px rgba(0,0,0,0.5))",
            }}>
              {/* Outer wood frame — thick, beveled, with grain */}
              <div className="relative rounded-[6px] overflow-hidden" style={{
                background: "linear-gradient(180deg, #A07828 0%, #8B6820 8%, #7A5A18 25%, #6B4E14 50%, #5C4210 75%, #4A3608 100%)",
                padding: "18px",
                boxShadow: "inset 0 2px 0 rgba(255,220,130,0.2), inset 0 -3px 0 rgba(0,0,0,0.4), inset 2px 0 0 rgba(255,220,130,0.08), inset -2px 0 0 rgba(0,0,0,0.2), 0 0 0 2px rgba(30,20,5,0.8)",
              }}>
                {/* Wood grain — horizontal lines across frame */}
                <div className="absolute inset-0 opacity-[0.1] pointer-events-none" style={{
                  backgroundImage: `
                    repeating-linear-gradient(180deg, transparent 0px, transparent 3px, rgba(60,40,10,0.3) 3px, rgba(60,40,10,0.15) 4px, transparent 4px, transparent 7px),
                    repeating-linear-gradient(180deg, transparent 0px, transparent 11px, rgba(60,40,10,0.2) 11px, rgba(60,40,10,0.1) 12px, transparent 12px, transparent 20px)
                  `,
                }} />
                {/* Top bevel highlight */}
                <div className="absolute top-0 left-0 right-0 h-[3px]" style={{
                  background: "linear-gradient(90deg, rgba(180,140,60,0.15) 0%, rgba(220,180,100,0.3) 30%, rgba(220,180,100,0.35) 50%, rgba(220,180,100,0.3) 70%, rgba(180,140,60,0.15) 100%)",
                }} />
                {/* Left bevel highlight */}
                <div className="absolute top-0 left-0 bottom-0 w-[3px]" style={{
                  background: "linear-gradient(180deg, rgba(220,180,100,0.2) 0%, rgba(200,160,80,0.15) 50%, rgba(160,120,50,0.08) 100%)",
                }} />

                {/* 2×2 compartment grid with thick wood dividers */}
                <div className="relative grid grid-cols-2" style={{ gap: 16 }}>

                  {/* Horizontal divider — full-width realistic wood plank */}
                  <div className="absolute left-[-18px] right-[-18px] top-1/2 z-10 pointer-events-none" style={{ height: 16, transform: "translateY(-50%)" }}>
                    <div className="absolute inset-0" style={{
                      background: "linear-gradient(180deg, #A07828 0%, #8B6820 20%, #7A5A18 50%, #6B4E14 80%, #5C4210 100%)",
                      boxShadow: "0 4px 10px rgba(0,0,0,0.5), 0 -1px 0 rgba(255,220,130,0.12)",
                    }} />
                    <div className="absolute top-0 left-0 right-0 h-[2px]" style={{
                      background: "linear-gradient(90deg, rgba(200,160,80,0.2), rgba(220,180,100,0.3) 50%, rgba(200,160,80,0.2))",
                    }} />
                    <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-black/20" />
                    <div className="absolute inset-0 opacity-[0.08]" style={{
                      backgroundImage: "repeating-linear-gradient(180deg, transparent 0px, transparent 2px, rgba(0,0,0,0.25) 2px, rgba(0,0,0,0.12) 3px, transparent 3px, transparent 5px)",
                    }} />
                  </div>

                  {/* Vertical divider — full-height realistic wood plank */}
                  <div className="absolute top-[-18px] bottom-[-18px] left-1/2 z-10 pointer-events-none" style={{ width: 16, transform: "translateX(-50%)" }}>
                    <div className="absolute inset-0" style={{
                      background: "linear-gradient(90deg, #A07828 0%, #8B6820 20%, #7A5A18 50%, #6B4E14 80%, #5C4210 100%)",
                      boxShadow: "4px 0 10px rgba(0,0,0,0.5), -1px 0 0 rgba(255,220,130,0.12)",
                    }} />
                    <div className="absolute top-0 left-0 bottom-0 w-[2px]" style={{
                      background: "linear-gradient(180deg, rgba(220,180,100,0.3), rgba(200,160,80,0.2) 50%, rgba(180,140,60,0.15))",
                    }} />
                    <div className="absolute top-0 right-0 bottom-0 w-[2px] bg-black/20" />
                    <div className="absolute inset-0 opacity-[0.08]" style={{
                      backgroundImage: "repeating-linear-gradient(90deg, transparent 0px, transparent 2px, rgba(0,0,0,0.25) 2px, rgba(0,0,0,0.12) 3px, transparent 3px, transparent 5px)",
                    }} />
                  </div>

                  {/* Top-left: Playlists */}
                  <div className="relative aspect-square rounded-[2px] overflow-hidden">
                    <CassetteCompartment count={allPlaylists.length} onClick={() => setActiveView("cassettes")} />
                  </div>

                  {/* Top-right: Tracks */}
                  <div className="relative aspect-square rounded-[2px] overflow-hidden">
                    <VinylCompartment count={savedTracks.length} onClick={() => setActiveView("vinyl")} />
                  </div>

                  {/* Bottom-left: Albums */}
                  <div className="relative aspect-square rounded-[2px] overflow-hidden">
                    <AlbumCompartment count={savedAlbums.length} onClick={() => setActiveView("records")} />
                  </div>

                  {/* Bottom-right: Artists */}
                  <div className="relative aspect-square rounded-[2px] overflow-hidden">
                    <ArtistCompartment count={savedArtists.length} onClick={() => setActiveView("folders")} />
                  </div>
                </div>
              </div>

              {/* Shadow beneath cabinet on the wall */}
              <div className="mx-6 h-8 rounded-b-[50%] bg-black/40 blur-2xl -mt-3" />
            </div>
          )}
        </div>
      </div>

      {/* ═══ OVERLAY PANELS ═══ */}

      {activeView === "cassettes" && (
        <OverlayPanel
          title="Playlists"
          subtitle={`${allPlaylists.length} playlists & mixes`}
          onClose={() => setActiveView(null)}
          action={
            <button
              onClick={() => { setActiveView(null); setModal("choose"); }}
              className="flex items-center gap-1.5 rounded-lg bg-accent/10 px-3 py-1.5 text-[11px] font-medium text-accent ring-1 ring-accent/20 transition-all hover:bg-accent/20"
            >
              <Plus className="h-3 w-3" />
              Add
            </button>
          }
        >
          {allPlaylists.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-muted/30">
              <Music className="h-12 w-12" />
              <p className="mt-3 text-xs font-medium text-muted/40">No playlists yet</p>
              <p className="mt-1 text-[10px] text-muted/20">Add a playlist to start your collection</p>
            </div>
          ) : (
            <div className="space-y-1">
              {allPlaylists.map((p) => (
                <PlaylistCard key={p.id} p={p} onRemove={handleRemove} isMine={isOwnPlaylist(p, userId)} />
              ))}
            </div>
          )}
        </OverlayPanel>
      )}

      {activeView === "vinyl" && (
        <OverlayPanel
          title="Saved Tracks"
          subtitle={`${savedTracks.length} records`}
          onClose={() => setActiveView(null)}
        >
          {savedTracks.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-muted/30">
              <Music className="h-12 w-12" />
              <p className="mt-3 text-xs font-medium text-muted/40">No saved tracks</p>
              <p className="mt-1 text-[10px] text-muted/20">Save tracks to add them here</p>
            </div>
          ) : (
            <div className="space-y-1">
              {savedTracks.map((item) => (
                <TrackCard key={item.id} item={item} onRemove={handleRemoveSaved} />
              ))}
            </div>
          )}
        </OverlayPanel>
      )}

      {activeView === "records" && (
        <OverlayPanel
          title="Saved Albums"
          subtitle={`${savedAlbums.length} releases`}
          onClose={() => setActiveView(null)}
        >
          {savedAlbums.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-muted/30">
              <Music className="h-12 w-12" />
              <p className="mt-3 text-xs font-medium text-muted/40">No saved albums</p>
              <p className="mt-1 text-[10px] text-muted/20">Save albums to fill your rack</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {savedAlbums.map((item) => (
                <AlbumCard key={item.id} item={item} onRemove={handleRemoveSaved} />
              ))}
            </div>
          )}
        </OverlayPanel>
      )}

      {activeView === "folders" && (
        <OverlayPanel
          title="Saved Artists"
          subtitle={`${savedArtists.length} artists`}
          onClose={() => setActiveView(null)}
        >
          {savedArtists.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-muted/30">
              <Music className="h-12 w-12" />
              <p className="mt-3 text-xs font-medium text-muted/40">No saved artists</p>
              <p className="mt-1 text-[10px] text-muted/20">Save artists to build your collection</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {savedArtists.map((item) => (
                <ArtistCard key={item.id} item={item} onRemove={handleRemoveSaved} />
              ))}
            </div>
          )}
        </OverlayPanel>
      )}

      {/* ═══ MODALS ═══ */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md" onClick={closeModal}>
          <div className="w-full max-w-sm mx-4 rounded-2xl ring-1 ring-border bg-surface p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>

            {modal === "choose" && (
              <>
                <h3 className="text-base font-semibold mb-5 text-white/90">Add to Collection</h3>
                <div className="flex flex-col gap-3">
                  <button
                    onClick={() => setModal("create")}
                    className="flex items-center gap-3 rounded-xl ring-1 ring-border p-4 text-left transition-all hover:bg-surface-hover hover:ring-accent/20"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                      <Plus className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white/90">Create new playlist</p>
                      <p className="text-xs text-muted/60">Start an empty playlist</p>
                    </div>
                  </button>
                  <button
                    onClick={() => setModal("import")}
                    className="flex items-center gap-3 rounded-xl ring-1 ring-border p-4 text-left transition-all hover:bg-surface-hover hover:ring-accent/20"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                      <Music className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white/90">Import playlist</p>
                      <p className="text-xs text-muted/60">From Spotify or YouTube Music</p>
                    </div>
                  </button>
                </div>
                <button onClick={closeModal} className="mt-5 w-full rounded-lg ring-1 ring-border py-2.5 text-sm text-muted/60 transition-colors hover:bg-surface-hover hover:text-white/80">
                  Cancel
                </button>
              </>
            )}

            {modal === "import" && (
              <>
                <div className="flex items-center gap-2.5 mb-5">
                  <button onClick={() => setModal("choose")} className="text-muted/60 hover:text-white transition-colors p-0.5">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <h3 className="text-base font-semibold text-white/90">Import playlist</h3>
                </div>
                <input
                  type="text"
                  placeholder="Spotify or YouTube Music playlist URL..."
                  value={importUrl}
                  onChange={(e) => { setImportUrl(e.target.value); setImportError(null); }}
                  onKeyDown={(e) => { if (e.key === "Enter") handleImport(); }}
                  autoFocus
                  className="w-full rounded-lg ring-1 ring-border bg-background py-2.5 px-3.5 text-sm text-white placeholder:text-muted/30 outline-none transition-all focus:ring-accent/50"
                />
                {importError && <p className="mt-2 text-xs text-red-400">{importError}</p>}
                <div className="mt-5 flex gap-2.5">
                  <button onClick={closeModal} className="flex-1 rounded-lg ring-1 ring-border py-2.5 text-sm text-muted/60 transition-colors hover:bg-surface-hover hover:text-white/80">
                    Cancel
                  </button>
                  <button
                    onClick={handleImport}
                    disabled={importing || !importUrl.trim()}
                    className="flex-1 rounded-lg bg-accent py-2.5 text-sm font-medium text-white transition-all hover:bg-accent-hover disabled:opacity-50 active:scale-[0.98]"
                  >
                    {importing ? "Importing..." : "Import"}
                  </button>
                </div>
              </>
            )}

            {modal === "create" && (
              <>
                <div className="flex items-center gap-2.5 mb-5">
                  <button onClick={() => setModal("choose")} className="text-muted/60 hover:text-white transition-colors p-0.5">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <h3 className="text-base font-semibold text-white/90">Create new playlist</h3>
                </div>
                <input
                  type="text"
                  placeholder="Playlist name"
                  value={createName}
                  onChange={(e) => { setCreateName(e.target.value); setCreateError(null); }}
                  onKeyDown={(e) => { if (e.key === "Enter") handleCreate(); }}
                  autoFocus
                  className="w-full rounded-lg ring-1 ring-border bg-background py-2.5 px-3.5 text-sm text-white placeholder:text-muted/30 outline-none transition-all focus:ring-accent/50"
                />
                {createError && <p className="mt-2 text-xs text-red-400">{createError}</p>}
                <div className="mt-5 flex gap-2.5">
                  <button onClick={closeModal} className="flex-1 rounded-lg ring-1 ring-border py-2.5 text-sm text-muted/60 transition-colors hover:bg-surface-hover hover:text-white/80">
                    Cancel
                  </button>
                  <button
                    onClick={handleCreate}
                    disabled={creating || !createName.trim()}
                    className="flex-1 rounded-lg bg-accent py-2.5 text-sm font-medium text-white transition-all hover:bg-accent-hover disabled:opacity-50 active:scale-[0.98]"
                  >
                    {creating ? "Creating..." : "Create"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
