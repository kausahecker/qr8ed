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

/* ═══════════════════════════════════════════════════════════════
   ISOMETRIC ROOM — Furniture pieces for the music collection
   ═══════════════════════════════════════════════════════════════ */

function IsometricRoom({
  trackCount, albumCount, playlistCount, artistCount, loading,
  onClickTracks, onClickAlbums, onClickPlaylists, onClickArtists,
}: {
  trackCount: number; albumCount: number; playlistCount: number; artistCount: number; loading: boolean;
  onClickTracks: () => void; onClickAlbums: () => void; onClickPlaylists: () => void; onClickArtists: () => void;
}) {
  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[70vh]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400/20 border-t-amber-400/70" />
      </div>
    );
  }

  return (
    <div className="relative w-full max-w-[900px] mx-auto" style={{ aspectRatio: "16/10" }}>
      {/* ── ROOM SHELL ── */}
      {/* Floor */}
      <div className="absolute bottom-0 left-0 right-0" style={{
        height: "45%",
        background: "linear-gradient(180deg, #5C3A1E 0%, #4A2E16 30%, #3E2612 100%)",
        borderTop: "3px solid #3A2210",
      }}>
        {/* Floorboard lines */}
        <div className="absolute inset-0 opacity-20" style={{
          backgroundImage: `
            repeating-linear-gradient(90deg, transparent 0px, transparent 79px, rgba(0,0,0,0.4) 79px, rgba(0,0,0,0.4) 80px),
            repeating-linear-gradient(180deg, transparent 0px, transparent 29px, rgba(0,0,0,0.15) 29px, rgba(0,0,0,0.15) 30px)
          `,
        }} />
        {/* Perspective gradient — darker at edges */}
        <div className="absolute inset-0" style={{
          background: "linear-gradient(180deg, rgba(0,0,0,0.15) 0%, transparent 20%, transparent 80%, rgba(0,0,0,0.25) 100%)",
        }} />
      </div>

      {/* Back wall */}
      <div className="absolute top-0 left-0 right-0" style={{
        height: "58%",
        background: "linear-gradient(180deg, #7B2D30 0%, #6E2528 40%, #5E2022 80%, #4A1A1C 100%)",
      }}>
        {/* Wallpaper texture — subtle vertical stripes */}
        <div className="absolute inset-0 opacity-[0.08]" style={{
          backgroundImage: "repeating-linear-gradient(90deg, rgba(255,255,255,0.1) 0px, rgba(255,255,255,0.1) 1px, transparent 1px, transparent 20px)",
        }} />
        {/* Damask-style pattern overlay */}
        <div className="absolute inset-0 opacity-[0.04]" style={{
          backgroundImage: `
            radial-gradient(ellipse 30px 40px at 30px 40px, rgba(255,220,180,0.3) 0%, transparent 60%),
            radial-gradient(ellipse 30px 40px at 90px 40px, rgba(255,220,180,0.3) 0%, transparent 60%)
          `,
          backgroundSize: "120px 80px",
        }} />
        {/* Warm ambient light from above */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[70%] h-[80%] pointer-events-none" style={{
          background: "radial-gradient(ellipse at top, rgba(255,200,120,0.08), transparent 70%)",
        }} />
      </div>

      {/* Baseboard / wainscoting */}
      <div className="absolute left-0 right-0" style={{
        top: "55%", height: "3%",
        background: "linear-gradient(180deg, #6B3A20 0%, #5A3018 50%, #4A2612 100%)",
        boxShadow: "0 2px 4px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,200,120,0.1)",
      }} />

      {/* ── CEILING LAMP ── */}
      <div className="absolute top-[2%] left-1/2 -translate-x-1/2 z-20 pointer-events-none">
        {/* Chain */}
        <div className="mx-auto w-[2px] h-[30px]" style={{
          background: "linear-gradient(180deg, #8B7030, #C4A45A, #8B7030)",
        }} />
        {/* Lamp shade */}
        <div className="relative mx-auto" style={{
          width: 80, height: 32,
          background: "linear-gradient(180deg, #D4A030 0%, #C49028 50%, #A87820 100%)",
          borderRadius: "2px 2px 40% 40%",
          boxShadow: "0 8px 30px rgba(255,180,60,0.15), 0 4px 12px rgba(255,160,40,0.1), inset 0 2px 0 rgba(255,230,150,0.3)",
        }}>
          <div className="absolute top-0 left-0 right-0 h-[3px] rounded-t-[2px]" style={{
            background: "linear-gradient(90deg, #A87820, #D4B040 50%, #A87820)",
          }} />
        </div>
        {/* Light cone */}
        <div className="absolute top-[55px] left-1/2 -translate-x-1/2" style={{
          width: 300, height: 200,
          background: "radial-gradient(ellipse at top, rgba(255,200,100,0.06), transparent 80%)",
        }} />
      </div>

      {/* ── RUG ── */}
      <div className="absolute z-10 pointer-events-none" style={{
        bottom: "8%", left: "20%", right: "20%", height: "18%",
        background: "linear-gradient(180deg, #8B3030 0%, #7B2828 50%, #6B2020 100%)",
        borderRadius: "50%",
        transform: "scaleY(0.35)",
        boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
      }}>
        {/* Rug pattern — concentric border */}
        <div className="absolute inset-[8%] rounded-[50%] border-2 border-amber-700/30" />
        <div className="absolute inset-[15%] rounded-[50%] border border-amber-800/20" />
        {/* Center medallion */}
        <div className="absolute inset-[30%] rounded-[50%]" style={{
          background: "radial-gradient(circle, rgba(180,120,40,0.15), transparent 70%)",
        }} />
      </div>

      {/* ── FURNITURE PIECES ── */}

      {/* 1. TURNTABLE ON DESK — Saved Tracks (center-left) */}
      <button onClick={onClickTracks} className="group absolute z-20 cursor-pointer" style={{
        left: "8%", bottom: "20%", width: "28%", height: "40%",
      }}>
        {/* Desk body */}
        <div className="absolute bottom-0 left-0 right-0" style={{ height: "55%" }}>
          {/* Desktop surface */}
          <div className="absolute top-0 left-0 right-0" style={{
            height: "20%",
            background: "linear-gradient(180deg, #8B6830 0%, #7A5A25 50%, #6B4E1C 100%)",
            boxShadow: "0 4px 12px rgba(0,0,0,0.5), inset 0 2px 0 rgba(255,220,130,0.15)",
            borderRadius: "2px",
          }} />
          {/* Desk front panel */}
          <div className="absolute top-[20%] left-[5%] right-[5%] bottom-[8%]" style={{
            background: "linear-gradient(180deg, #6B4E1C 0%, #5C4215 50%, #4A3610 100%)",
            boxShadow: "inset 0 1px 0 rgba(255,200,100,0.08), inset 0 -1px 0 rgba(0,0,0,0.3)",
            borderRadius: "0 0 2px 2px",
          }}>
            {/* Drawer */}
            <div className="absolute top-[15%] left-[10%] right-[10%] bottom-[25%] rounded-[1px]" style={{
              background: "linear-gradient(180deg, #5C4215 0%, #503A12 100%)",
              boxShadow: "inset 0 1px 2px rgba(0,0,0,0.3), 0 1px 0 rgba(255,200,100,0.05)",
            }}>
              {/* Drawer handle */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{
                width: 12, height: 5,
                background: "linear-gradient(180deg, #C4A45A, #A08040)",
                boxShadow: "0 1px 2px rgba(0,0,0,0.4)",
              }} />
            </div>
          </div>
          {/* Legs */}
          <div className="absolute bottom-0 left-[8%] w-[6%] h-[10%] bg-[#4A3610]" style={{ boxShadow: "1px 0 2px rgba(0,0,0,0.3)" }} />
          <div className="absolute bottom-0 right-[8%] w-[6%] h-[10%] bg-[#4A3610]" style={{ boxShadow: "-1px 0 2px rgba(0,0,0,0.3)" }} />
        </div>

        {/* Turntable on the desk */}
        <div className="absolute left-[10%] right-[10%]" style={{ top: "10%", height: "35%" }}>
          {/* Turntable base */}
          <div className="absolute inset-0 rounded-[3px]" style={{
            background: "linear-gradient(180deg, #2a2420 0%, #1e1a16 50%, #161210 100%)",
            boxShadow: "0 3px 10px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.05)",
          }} />
          {/* Platter */}
          <div className="absolute left-[12%] top-[12%] rounded-full" style={{
            width: "55%", aspectRatio: "1",
            background: `radial-gradient(circle,
              #1a1a1a 0%, #111 20%, #1a1a1a 25%, #111 30%,
              #1a1a1a 35%, #111 40%, #1a1a1a 45%, #111 50%,
              #1a1a1a 55%, #111 60%, #1a1a1a 65%, #0a0a0a 100%)`,
            boxShadow: "0 1px 4px rgba(0,0,0,0.5), inset 0 0 10px rgba(0,0,0,0.5)",
          }}>
            {/* Center label */}
            <div className="absolute inset-[35%] rounded-full" style={{
              background: trackCount > 0
                ? "radial-gradient(circle, #C23B6B, #8B2252)"
                : "radial-gradient(circle, #333, #222)",
            }}>
              <div className="absolute inset-[35%] rounded-full bg-black/40" />
            </div>
          </div>
          {/* Tonearm */}
          <div className="absolute right-[15%] top-[8%]" style={{
            width: "3px", height: "60%",
            background: "linear-gradient(180deg, #888, #666)",
            transformOrigin: "top center",
            transform: "rotate(-20deg)",
            borderRadius: "2px",
            boxShadow: "1px 1px 3px rgba(0,0,0,0.5)",
          }}>
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[7px] h-[7px] rounded-full" style={{
              background: "radial-gradient(circle, #999, #555)",
              boxShadow: "0 1px 2px rgba(0,0,0,0.5)",
            }} />
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[5px] h-[3px] rounded-b" style={{
              background: "#666",
            }} />
          </div>
          {/* Power light */}
          {trackCount > 0 && (
            <div className="absolute bottom-[15%] right-[12%] w-[4px] h-[4px] rounded-full" style={{
              background: "#4ADE80",
              boxShadow: "0 0 6px rgba(74,222,128,0.6)",
            }} />
          )}
        </div>

        {/* Label */}
        <div className="absolute bottom-[57%] left-1/2 -translate-x-1/2 z-30">
          <div className="px-3 py-1 rounded-sm whitespace-nowrap" style={{
            background: "linear-gradient(180deg, #C4A45A, #A08040)",
            boxShadow: "0 2px 4px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,230,150,0.3)",
          }}>
            <p className="text-[8px] font-bold text-[#2a2010] tracking-[0.15em] uppercase">Tracks</p>
          </div>
          <p className="text-[8px] text-amber-300/30 text-center mt-0.5">{trackCount}</p>
        </div>

        {/* Hover glow */}
        <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" style={{
          boxShadow: "0 0 30px rgba(255,200,80,0.12)",
          background: "radial-gradient(ellipse at center, rgba(255,200,80,0.04), transparent 70%)",
        }} />
      </button>

      {/* 2. BOOKSHELF — Saved Albums (back wall, right of center) */}
      <button onClick={onClickAlbums} className="group absolute z-15 cursor-pointer" style={{
        right: "8%", bottom: "22%", width: "24%", height: "55%",
      }}>
        {/* Shelf frame */}
        <div className="absolute inset-0 rounded-[2px]" style={{
          background: "linear-gradient(180deg, #7A5A25 0%, #6B4E1C 20%, #5C4215 80%, #4A3610 100%)",
          boxShadow: "0 6px 20px rgba(0,0,0,0.5), inset 0 2px 0 rgba(255,220,130,0.1), inset 0 -2px 0 rgba(0,0,0,0.3), inset 2px 0 0 rgba(255,220,130,0.05), inset -2px 0 0 rgba(0,0,0,0.2)",
        }}>
          {/* Wood grain */}
          <div className="absolute inset-0 opacity-[0.08]" style={{
            backgroundImage: "repeating-linear-gradient(180deg, transparent 0px, transparent 4px, rgba(0,0,0,0.3) 4px, transparent 5px, transparent 10px)",
          }} />
        </div>

        {/* Back panel (darker, behind books) */}
        <div className="absolute inset-[6%]" style={{
          background: "linear-gradient(180deg, #2a2210 0%, #221c0e 100%)",
        }} />

        {/* Top shelf — books */}
        <div className="absolute left-[8%] right-[8%] flex items-end gap-[1px]" style={{ top: "6%", height: "28%" }}>
          {albumCount === 0 ? (
            <div className="w-full h-full flex items-center justify-center opacity-10">
              <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="#C4A45A" strokeWidth="1"><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="3" /></svg>
            </div>
          ) : (
            <>
              {Array.from({ length: Math.min(albumCount, 7) }).map((_, i) => {
                const colors = ["#8B2252", "#2E4B8B", "#6B3A2E", "#4B8B2E", "#6B2E8B", "#8B6B2E", "#2E6B6B"];
                const heights = [90, 82, 95, 78, 88, 85, 92];
                return (
                  <div key={i} className="relative flex-shrink-0" style={{
                    width: "12%", height: `${heights[i]}%`, minHeight: 20,
                  }}>
                    <div className="absolute inset-0 rounded-t-[1px]" style={{
                      background: `linear-gradient(90deg, ${colors[i]}cc, ${colors[i]} 50%, ${colors[i]}99)`,
                      boxShadow: "1px 0 1px rgba(0,0,0,0.3), inset 1px 0 0 rgba(255,255,255,0.08)",
                    }} />
                    <div className="absolute left-1/2 -translate-x-1/2 top-[12%] bottom-[12%] w-[1px] bg-white/10 rounded-full" />
                  </div>
                );
              })}
            </>
          )}
        </div>
        {/* Shelf divider */}
        <div className="absolute left-0 right-0" style={{
          top: "34%", height: "4%",
          background: "linear-gradient(180deg, #7A5A25 0%, #5C4215 100%)",
          boxShadow: "0 2px 4px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,220,130,0.1)",
        }} />

        {/* Bottom shelf — more books */}
        <div className="absolute left-[8%] right-[8%] flex items-end gap-[1px]" style={{ top: "40%", height: "28%" }}>
          {albumCount <= 7 ? (
            <div className="w-full h-full flex items-center justify-center opacity-10">
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="#C4A45A" strokeWidth="1"><circle cx="12" cy="12" r="10" /></svg>
            </div>
          ) : (
            <>
              {Array.from({ length: Math.min(albumCount - 7, 6) }).map((_, i) => {
                const colors = ["#5A2E6B", "#8B5040", "#3E5F8B", "#5F8B3E", "#8B8B3E", "#6B2E6B"];
                const heights = [88, 92, 80, 95, 84, 90];
                return (
                  <div key={i} className="relative flex-shrink-0" style={{
                    width: "14%", height: `${heights[i]}%`, minHeight: 16,
                  }}>
                    <div className="absolute inset-0 rounded-t-[1px]" style={{
                      background: `linear-gradient(90deg, ${colors[i]}cc, ${colors[i]} 50%, ${colors[i]}99)`,
                      boxShadow: "1px 0 1px rgba(0,0,0,0.3)",
                    }} />
                  </div>
                );
              })}
            </>
          )}
        </div>
        {/* Bottom shelf divider */}
        <div className="absolute left-0 right-0" style={{
          top: "68%", height: "4%",
          background: "linear-gradient(180deg, #7A5A25 0%, #5C4215 100%)",
          boxShadow: "0 2px 4px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,220,130,0.1)",
        }} />

        {/* Cabinet bottom — vinyl crate area */}
        <div className="absolute left-[8%] right-[8%] flex items-center justify-center" style={{ top: "74%", height: "20%" }}>
          {albumCount > 0 && (
            <div className="relative w-[60%] h-[70%] rounded-[2px]" style={{
              background: "linear-gradient(180deg, #3A2E1A, #2E2414)",
              boxShadow: "inset 0 1px 3px rgba(0,0,0,0.4)",
            }}>
              {/* Vinyl records in crate */}
              <div className="absolute inset-[10%] flex items-end gap-[1px]">
                {Array.from({ length: Math.min(albumCount, 4) }).map((_, i) => (
                  <div key={i} className="flex-1 h-[90%] rounded-t-sm" style={{
                    background: `linear-gradient(90deg, #0a0a0a, #1a1a1a 50%, #0a0a0a)`,
                    boxShadow: "0 0 1px rgba(255,255,255,0.05)",
                  }} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Label */}
        <div className="absolute bottom-[2%] left-1/2 -translate-x-1/2 z-30">
          <div className="px-3 py-1 rounded-sm whitespace-nowrap" style={{
            background: "linear-gradient(180deg, #C4A45A, #A08040)",
            boxShadow: "0 2px 4px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,230,150,0.3)",
          }}>
            <p className="text-[8px] font-bold text-[#2a2010] tracking-[0.15em] uppercase">Albums</p>
          </div>
          <p className="text-[8px] text-amber-300/30 text-center mt-0.5">{albumCount}</p>
        </div>

        {/* Hover glow */}
        <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" style={{
          boxShadow: "0 0 30px rgba(255,200,80,0.12)",
          background: "radial-gradient(ellipse at center, rgba(255,200,80,0.04), transparent 70%)",
        }} />
      </button>

      {/* 3. CASSETTE RACK ON SIDE TABLE — Playlists (center) */}
      <button onClick={onClickPlaylists} className="group absolute z-20 cursor-pointer" style={{
        left: "36%", bottom: "18%", width: "26%", height: "36%",
      }}>
        {/* Side table */}
        <div className="absolute bottom-0 left-[10%] right-[10%]" style={{ height: "35%" }}>
          {/* Tabletop */}
          <div className="absolute top-0 left-0 right-0" style={{
            height: "25%",
            background: "linear-gradient(180deg, #7A5A25 0%, #6B4E1C 100%)",
            boxShadow: "0 3px 8px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,220,130,0.12)",
            borderRadius: "2px",
          }} />
          {/* Table legs (tapered mid-century style) */}
          <div className="absolute bottom-0 left-[12%] w-[5%] h-[75%]" style={{
            background: "linear-gradient(90deg, #6B4E1C, #5C4215, #4A3610)",
            transform: "rotate(-3deg)", transformOrigin: "top center",
          }} />
          <div className="absolute bottom-0 right-[12%] w-[5%] h-[75%]" style={{
            background: "linear-gradient(90deg, #6B4E1C, #5C4215, #4A3610)",
            transform: "rotate(3deg)", transformOrigin: "top center",
          }} />
        </div>

        {/* Cassette rack on the table */}
        <div className="absolute left-[5%] right-[5%]" style={{ top: "5%", height: "58%" }}>
          {/* Rack body */}
          <div className="absolute inset-0 rounded-[2px]" style={{
            background: "linear-gradient(180deg, #2a2420 0%, #1e1a16 100%)",
            boxShadow: "0 3px 8px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.03)",
          }} />

          {/* Cassette slots */}
          <div className="absolute inset-[8%] flex flex-col gap-[4%] justify-center">
            {Array.from({ length: Math.min(Math.max(Math.ceil(playlistCount / 2), 1), 4) }).map((_, i) => {
              const tapeColors = [
                { body: "#C23B6B", label: "#E8A0B8" },
                { body: "#3E5F8B", label: "#8AAED4" },
                { body: "#6B8B3E", label: "#A8D48A" },
                { body: "#8B4F3E", label: "#D4A88A" },
              ];
              const c = tapeColors[i % tapeColors.length];
              const show = playlistCount > 0;
              return (
                <div key={i} className="relative w-full" style={{ height: "22%" }}>
                  <div className="absolute inset-0 rounded-[2px]" style={{
                    background: show ? `linear-gradient(180deg, ${c.body}, ${c.body}cc)` : "#1a1510",
                    boxShadow: show ? "0 1px 3px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)" : "none",
                  }} />
                  {show && (
                    <>
                      <div className="absolute top-[10%] left-[12%] right-[12%] h-[40%] rounded-[1px]" style={{
                        background: `linear-gradient(180deg, ${c.label}, ${c.label}bb)`,
                      }}>
                        <div className="flex flex-col justify-center h-full px-[15%] gap-[2px]">
                          <div className="h-[1px] w-[55%] bg-black/15 rounded-full" />
                          <div className="h-[1px] w-[35%] bg-black/10 rounded-full" />
                        </div>
                      </div>
                      {/* Reel windows */}
                      <div className="absolute bottom-[8%] left-[20%] w-[16%] aspect-square rounded-full bg-black/50" />
                      <div className="absolute bottom-[8%] right-[20%] w-[16%] aspect-square rounded-full bg-black/50" />
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Label */}
        <div className="absolute bottom-[36%] left-1/2 -translate-x-1/2 z-30">
          <div className="px-3 py-1 rounded-sm whitespace-nowrap" style={{
            background: "linear-gradient(180deg, #C4A45A, #A08040)",
            boxShadow: "0 2px 4px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,230,150,0.3)",
          }}>
            <p className="text-[8px] font-bold text-[#2a2010] tracking-[0.15em] uppercase">Playlists</p>
          </div>
          <p className="text-[8px] text-amber-300/30 text-center mt-0.5">{playlistCount}</p>
        </div>

        {/* Hover glow */}
        <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" style={{
          boxShadow: "0 0 30px rgba(255,200,80,0.12)",
          background: "radial-gradient(ellipse at center, rgba(255,200,80,0.04), transparent 70%)",
        }} />
      </button>

      {/* 4. FILING CABINET — Saved Artists (far right, floor level) */}
      <button onClick={onClickArtists} className="group absolute z-20 cursor-pointer" style={{
        right: "2%", bottom: "12%", width: "16%", height: "35%",
      }}>
        {/* Cabinet body */}
        <div className="absolute inset-0 rounded-[2px]" style={{
          background: "linear-gradient(180deg, #4A5560 0%, #3E4850 30%, #353E45 70%, #2E363C 100%)",
          boxShadow: "0 4px 12px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05), inset 0 -1px 0 rgba(0,0,0,0.3)",
        }}>
          {/* Top bevel */}
          <div className="absolute top-0 left-0 right-0 h-[3%]" style={{
            background: "linear-gradient(90deg, #5A6570, #6A7580 50%, #5A6570)",
          }} />
        </div>

        {/* Drawers */}
        {[0, 1, 2].map((i) => (
          <div key={i} className="absolute left-[8%] right-[8%]" style={{
            top: `${8 + i * 30}%`, height: "26%",
          }}>
            <div className="absolute inset-0 rounded-[1px]" style={{
              background: "linear-gradient(180deg, #3E4850 0%, #353E45 50%, #2E363C 100%)",
              boxShadow: "inset 0 1px 2px rgba(0,0,0,0.3), 0 1px 0 rgba(255,255,255,0.03)",
            }}>
              {/* Handle */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-sm" style={{
                width: "35%", height: "20%",
                background: "linear-gradient(180deg, #C4A45A, #A08040)",
                boxShadow: "0 1px 3px rgba(0,0,0,0.5)",
              }} />
              {/* Label holder */}
              <div className="absolute top-[15%] left-1/2 -translate-x-1/2 rounded-[1px]" style={{
                width: "50%", height: "25%",
                background: "linear-gradient(180deg, #D4C8A0, #C4B890)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.3)",
              }}>
                {artistCount > 0 && (
                  <div className="flex flex-col justify-center h-full px-[15%] gap-[1px]">
                    <div className="h-[1px] w-[60%] bg-black/15 rounded-full" />
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

        {/* Label */}
        <div className="absolute -bottom-[12%] left-1/2 -translate-x-1/2 z-30">
          <div className="px-3 py-1 rounded-sm whitespace-nowrap" style={{
            background: "linear-gradient(180deg, #C4A45A, #A08040)",
            boxShadow: "0 2px 4px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,230,150,0.3)",
          }}>
            <p className="text-[8px] font-bold text-[#2a2010] tracking-[0.15em] uppercase">Artists</p>
          </div>
          <p className="text-[8px] text-amber-300/30 text-center mt-0.5">{artistCount}</p>
        </div>

        {/* Hover glow */}
        <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" style={{
          boxShadow: "0 0 30px rgba(255,200,80,0.12)",
          background: "radial-gradient(ellipse at center, rgba(255,200,80,0.04), transparent 70%)",
        }} />
      </button>

      {/* ── DECORATIVE ELEMENTS ── */}

      {/* Potted plant (left side, on floor) */}
      <div className="absolute z-15 pointer-events-none" style={{
        left: "2%", bottom: "14%", width: "8%", height: "25%",
      }}>
        {/* Pot */}
        <div className="absolute bottom-0 left-[15%] right-[15%]" style={{
          height: "30%",
          background: "linear-gradient(180deg, #A05530 0%, #8B4525 50%, #6B3518 100%)",
          borderRadius: "0 0 20% 20%",
          boxShadow: "0 2px 4px rgba(0,0,0,0.4)",
        }}>
          {/* Pot rim */}
          <div className="absolute -top-[8%] left-[-5%] right-[-5%] h-[18%] rounded-[2px]" style={{
            background: "linear-gradient(180deg, #B06838, #A05530)",
          }} />
        </div>
        {/* Leaves */}
        <div className="absolute bottom-[28%] left-1/2 -translate-x-1/2 w-full h-[75%]">
          {[{ r: -30, x: -20, h: 80 }, { r: -10, x: -5, h: 95 }, { r: 15, x: 10, h: 85 }, { r: 35, x: 20, h: 70 }, { r: -45, x: -15, h: 60 }].map((leaf, i) => (
            <div key={i} className="absolute bottom-0 left-1/2" style={{
              width: 5, height: `${leaf.h}%`,
              background: `linear-gradient(180deg, ${i % 2 === 0 ? "#3A6B30" : "#2E5A26"} 0%, #1E4018 100%)`,
              borderRadius: "50% 50% 0 0",
              transform: `translateX(${leaf.x}%) rotate(${leaf.r}deg)`,
              transformOrigin: "bottom center",
            }} />
          ))}
        </div>
      </div>

      {/* Small plant on desk (right side) */}
      <div className="absolute z-25 pointer-events-none" style={{
        left: "30%", bottom: "50%", width: "5%", height: "10%",
      }}>
        <div className="absolute bottom-0 left-[20%] right-[20%] h-[35%] rounded-b-[30%]" style={{
          background: "linear-gradient(180deg, #A05530, #8B4525)",
        }} />
        {[-15, 0, 20].map((r, i) => (
          <div key={i} className="absolute bottom-[32%] left-1/2" style={{
            width: 3, height: "60%",
            background: `linear-gradient(180deg, #4A8B40, #2E5A26)`,
            borderRadius: "50% 50% 0 0",
            transform: `translateX(-50%) rotate(${r}deg)`,
            transformOrigin: "bottom center",
          }} />
        ))}
      </div>

      {/* Picture frame on wall */}
      <div className="absolute z-5 pointer-events-none" style={{
        left: "42%", top: "8%", width: "16%", height: "22%",
      }}>
        {/* Frame */}
        <div className="absolute inset-0 rounded-[1px]" style={{
          background: "linear-gradient(135deg, #8B6830 0%, #6B4E1C 100%)",
          boxShadow: "0 3px 8px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,220,130,0.1)",
          padding: 4,
        }}>
          <div className="w-full h-full rounded-[1px]" style={{
            background: "linear-gradient(135deg, #2a2820 0%, #1e1c18 100%)",
          }}>
            {/* Abstract art */}
            <div className="w-full h-full relative overflow-hidden rounded-[1px]">
              <div className="absolute inset-0" style={{
                background: "linear-gradient(135deg, #1a2a3a 0%, #2a1a2a 50%, #1a2a1a 100%)",
              }} />
              <div className="absolute top-[20%] left-[30%] w-[40%] h-[40%] rounded-full opacity-30" style={{
                background: "radial-gradient(circle, #C4A45A, transparent)",
              }} />
            </div>
          </div>
        </div>
      </div>

      {/* Wall clock */}
      <div className="absolute z-5 pointer-events-none" style={{
        right: "15%", top: "6%", width: "8%", aspectRatio: "1",
      }}>
        <div className="absolute inset-0 rounded-full" style={{
          background: "linear-gradient(135deg, #8B6830 0%, #6B4E1C 100%)",
          boxShadow: "0 3px 8px rgba(0,0,0,0.5)",
          padding: 3,
        }}>
          <div className="w-full h-full rounded-full" style={{
            background: "linear-gradient(180deg, #F5F0E0 0%, #E8E0D0 100%)",
          }}>
            <div className="absolute inset-[20%] flex items-center justify-center">
              <div className="w-[2px] h-[35%] bg-[#2a2010] rounded-full" style={{
                transform: "rotate(-30deg)", transformOrigin: "bottom center",
                position: "absolute", bottom: "50%",
              }} />
              <div className="w-[1px] h-[45%] bg-[#2a2010] rounded-full" style={{
                transform: "rotate(60deg)", transformOrigin: "bottom center",
                position: "absolute", bottom: "50%",
              }} />
              <div className="w-[3px] h-[3px] rounded-full bg-[#2a2010] absolute" />
            </div>
          </div>
        </div>
      </div>
    </div>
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
      <div className="min-h-screen overflow-hidden" style={{
        background: "linear-gradient(180deg, #1a1210 0%, #12100e 40%, #0e0c0a 100%)",
      }}>
        {/* Warm ambient vignette */}
        <div className="fixed inset-0 pointer-events-none" style={{
          background: "radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.4) 100%)",
        }} />

        {/* Page header */}
        <div className="relative z-10 pt-8 pb-2 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-amber-200/80" style={{
            textShadow: "0 1px 4px rgba(0,0,0,0.5), 0 0 20px rgba(200,160,80,0.1)",
          }}>
            The Listening Room
          </h1>
          <p className="mt-1 text-[11px] text-amber-300/25 uppercase tracking-[0.3em]">tap a piece to browse</p>
        </div>

        {/* ═══ THE ROOM ═══ */}
        <div className="relative z-10 px-4 py-4">
          <IsometricRoom
            trackCount={savedTracks.length}
            albumCount={savedAlbums.length}
            playlistCount={allPlaylists.length}
            artistCount={savedArtists.length}
            loading={loading}
            onClickTracks={() => setActiveView("vinyl")}
            onClickAlbums={() => setActiveView("records")}
            onClickPlaylists={() => setActiveView("cassettes")}
            onClickArtists={() => setActiveView("folders")}
          />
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
