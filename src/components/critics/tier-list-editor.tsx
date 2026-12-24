"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { ArrowLeft, Plus, Search, X, Save, Bookmark, Play, Users, Eye, GripVertical, Trash2 } from "lucide-react";
import { toast } from "sonner";

type PoolItem = {
  id?: string;
  entityId: string;
  entityName: string;
  entityImage?: string;
  entityArtist?: string;
  position: number;
};

type TierItem = {
  entityId: string;
  entityName: string;
  entityImage?: string;
  entityArtist?: string;
  tier: string;
  position: number;
};

type SearchResult = {
  id: string;
  name: string;
  image?: string;
  artist?: string;
};

type PlayData = {
  id: string;
  user: { id: string; name: string | null; image: string | null };
  createdAt: string;
  tiers: Record<string, TierItem[]>;
};

type TierDef = { name: string; color: string };

const TIER_COLOR_OPTIONS = [
  { id: "red", label: "Red", classes: "bg-red-500/20 border-red-500/30 text-red-400", dot: "bg-red-400" },
  { id: "orange", label: "Orange", classes: "bg-orange-500/20 border-orange-500/30 text-orange-400", dot: "bg-orange-400" },
  { id: "yellow", label: "Yellow", classes: "bg-yellow-500/20 border-yellow-500/30 text-yellow-400", dot: "bg-yellow-400" },
  { id: "green", label: "Green", classes: "bg-green-500/20 border-green-500/30 text-green-400", dot: "bg-green-400" },
  { id: "blue", label: "Blue", classes: "bg-blue-500/20 border-blue-500/30 text-blue-400", dot: "bg-blue-400" },
  { id: "purple", label: "Purple", classes: "bg-purple-500/20 border-purple-500/30 text-purple-400", dot: "bg-purple-400" },
  { id: "pink", label: "Pink", classes: "bg-pink-500/20 border-pink-500/30 text-pink-400", dot: "bg-pink-400" },
  { id: "cyan", label: "Cyan", classes: "bg-cyan-500/20 border-cyan-500/30 text-cyan-400", dot: "bg-cyan-400" },
];

const DEFAULT_TIERS: TierDef[] = [
  { name: "S", color: "red" },
  { name: "A", color: "orange" },
  { name: "B", color: "yellow" },
  { name: "C", color: "green" },
  { name: "D", color: "blue" },
  { name: "F", color: "purple" },
];

function getTierClasses(color: string): string {
  return TIER_COLOR_OPTIONS.find(c => c.id === color)?.classes ?? "bg-white/[0.06] border-white/[0.1] text-muted-foreground";
}

type Props = {
  tierListId?: string | null;
  onClose: () => void;
  onSaved: () => void;
};

export default function TierListEditor({ tierListId, onClose, onSaved }: Props) {
  const { data: session } = useSession();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [entityType, setEntityType] = useState("track");
  const [pool, setPool] = useState<PoolItem[]>([]);
  const [tierDefs, setTierDefs] = useState<TierDef[]>([...DEFAULT_TIERS]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(!!tierListId);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [ownerName, setOwnerName] = useState<string | null>(null);
  const [playCount, setPlayCount] = useState(0);

  // "create" = editing the pool (owner only, or new)
  // "play" = ranking items into tiers
  // "view" = viewing rankings
  const [mode, setMode] = useState<"create" | "play" | "view">("create");

  // Play state
  const [playItems, setPlayItems] = useState<TierItem[]>([]);
  const [myPlayLoaded, setMyPlayLoaded] = useState(false);

  // View state
  const [otherPlays, setOtherPlays] = useState<PlayData[]>([]);
  const [viewingPlay, setViewingPlay] = useState<PlayData | null>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [savingToLibrary, setSavingToLibrary] = useState(false);

  const isOwner = session?.user?.id === ownerId;

  useEffect(() => {
    if (!tierListId) return;
    (async () => {
      try {
        const res = await fetch(`/api/critics/tier-lists/${tierListId}`);
        if (!res.ok) throw new Error();
        const data = await res.json();
        setTitle(data.title);
        setDescription(data.description ?? "");
        setEntityType(data.entityType);
        setOwnerId(data.userId);
        setOwnerName(data.user?.name ?? null);
        setPlayCount(data.playCount ?? 0);
        if (Array.isArray(data.tiers) && data.tiers.length > 0) {
          setTierDefs(data.tiers);
        }

        const poolItems: PoolItem[] = (data.pool ?? data.items ?? []).map((item: PoolItem, i: number) => ({
          entityId: item.entityId,
          entityName: item.entityName,
          entityImage: item.entityImage,
          entityArtist: item.entityArtist,
          position: i,
        }));
        setPool(poolItems);

        if (data.myPlay) {
          const loaded: TierItem[] = [];
          const loadedTierNames = Array.isArray(data.tiers) && data.tiers.length > 0
            ? (data.tiers as TierDef[]).map(t => t.name)
            : DEFAULT_TIERS.map(t => t.name);
          for (const tierName of loadedTierNames) {
            const tierItems = (data.myPlay.tiers?.[tierName] ?? []) as TierItem[];
            tierItems.forEach((item, i) => loaded.push({ ...item, tier: tierName, position: i }));
          }
          setPlayItems(loaded);
          setMyPlayLoaded(true);
        }

        if (data.userId === session?.user?.id) {
          setMode(data.myPlay ? "view" : "create");
        } else {
          setMode(data.myPlay ? "view" : "play");
        }

        const playsRes = await fetch(`/api/critics/tier-lists/${tierListId}/plays?limit=20`);
        if (playsRes.ok) {
          const playsData = await playsRes.json();
          setOtherPlays(playsData.plays ?? []);
        }
      } catch {
        toast.error("Failed to load tier list");
        onClose();
      } finally {
        setLoading(false);
      }
    })();
  }, [tierListId, onClose, session?.user?.id]);

  const doSearch = useCallback(async (q: string) => {
    if (q.length < 2) { setSearchResults([]); return; }
    setSearching(true);
    try {
      const res = await fetch(`/api/music/search?q=${encodeURIComponent(q)}&type=${entityType}&limit=8`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setSearchResults(
        (data.results ?? data.tracks ?? data.artists ?? data.releases ?? data.playlists ?? []).map((r: Record<string, unknown>) => ({
          id: r.id as string,
          name: (r.name ?? r.title) as string,
          image: r.image as string | undefined,
          artist: (r.artist ?? r.artistName) as string | undefined,
        }))
      );
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  }, [entityType]);

  const addToPool = (result: SearchResult) => {
    if (pool.some(i => i.entityId === result.id)) {
      toast.error("Already in this tier list");
      return;
    }
    setPool(prev => [...prev, {
      entityId: result.id,
      entityName: result.name,
      entityImage: result.image,
      entityArtist: result.artist,
      position: prev.length,
    }]);
    setSearchQuery("");
    setSearchResults([]);
  };

  const removeFromPool = (entityId: string) => {
    setPool(prev => prev.filter(i => i.entityId !== entityId));
  };

  const movePlayItem = (entityId: string, newTier: string) => {
    setPlayItems(prev => {
      const existing = prev.find(i => i.entityId === entityId);
      if (existing) {
        return prev.map(i =>
          i.entityId === entityId
            ? { ...i, tier: newTier, position: prev.filter(x => x.tier === newTier).length }
            : i
        );
      }
      const poolItem = pool.find(i => i.entityId === entityId);
      if (!poolItem) return prev;
      return [...prev, {
        entityId: poolItem.entityId,
        entityName: poolItem.entityName,
        entityImage: poolItem.entityImage,
        entityArtist: poolItem.entityArtist,
        tier: newTier,
        position: prev.filter(x => x.tier === newTier).length,
      }];
    });
  };

  const removePlayItem = (entityId: string) => {
    setPlayItems(prev => prev.filter(i => i.entityId !== entityId));
  };

  const savePool = async () => {
    if (!title.trim()) { toast.error("Title is required"); return; }
    if (pool.length === 0) { toast.error("Add at least one item"); return; }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        entityType,
        tiers: tierDefs,
        items: pool.map((i, idx) => ({
          entityId: i.entityId,
          entityName: i.entityName,
          entityImage: i.entityImage,
          entityArtist: i.entityArtist,
          position: idx,
        })),
      };
      const url = tierListId ? `/api/critics/tier-lists/${tierListId}` : "/api/critics/tier-lists";
      const res = await fetch(url, {
        method: tierListId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      toast.success(tierListId ? "Tier list updated" : "Tier list created — now rank them!");

      if (!tierListId) {
        onSaved();
        return;
      }
      onSaved();
    } catch {
      toast.error("Failed to save tier list");
    } finally {
      setSaving(false);
    }
  };

  const savePlay = async () => {
    if (playItems.length === 0) { toast.error("Rank at least one item"); return; }
    setSaving(true);
    try {
      const res = await fetch(`/api/critics/tier-lists/${tierListId}/play`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: playItems.map((i, idx) => ({
            tier: i.tier,
            entityId: i.entityId,
            entityName: i.entityName,
            entityImage: i.entityImage,
            entityArtist: i.entityArtist,
            position: idx,
          })),
        }),
      });
      if (!res.ok) throw new Error();
      toast.success("Your ranking saved!");
      setMyPlayLoaded(true);
      setMode("view");

      const playsRes = await fetch(`/api/critics/tier-lists/${tierListId}/plays?limit=20`);
      if (playsRes.ok) {
        const playsData = await playsRes.json();
        setOtherPlays(playsData.plays ?? []);
      }
    } catch {
      toast.error("Failed to save ranking");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-accent" />
      </div>
    );
  }

  // Viewing another user's individual ranking
  if (viewingPlay) {
    return (
      <div>
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => setViewingPlay(null)} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" />
            Back to rankings
          </button>
        </div>
        <div className="flex items-center gap-3 mb-4">
          {viewingPlay.user.image && <img src={viewingPlay.user.image} alt="" className="h-8 w-8 rounded-full ring-1 ring-white/10" referrerPolicy="no-referrer" />}
          <div>
            <p className="text-sm font-semibold">{viewingPlay.user.name ?? "Anonymous"}&apos;s Ranking</p>
            <p className="text-xs text-muted-foreground">{title}</p>
          </div>
        </div>
        <div className="space-y-2">
          {tierDefs.map(td => {
            const tierItems = viewingPlay.tiers[td.name] ?? [];
            return (
              <div key={td.name} className="flex gap-2">
                <div className={`w-14 shrink-0 flex items-center justify-center rounded-lg border font-bold text-lg ${getTierClasses(td.color)}`}>
                  {td.name}
                </div>
                <div className="flex-1 min-h-[52px] rounded-lg border border-white/[0.06] bg-white/[0.01] p-1.5 flex flex-wrap gap-1.5 items-center">
                  {tierItems.map((item: TierItem) => (
                    <div key={item.entityId} className="flex items-center gap-2 rounded-md bg-white/[0.04] border border-white/[0.06] px-2 py-1.5">
                      {item.entityImage ? (
                        <img src={item.entityImage} alt="" className="h-8 w-8 rounded object-cover ring-1 ring-white/10" />
                      ) : (
                        <div className="h-8 w-8 rounded bg-white/[0.04]" />
                      )}
                      <div className="min-w-0 max-w-[120px]">
                        <p className="text-xs font-medium truncate">{item.entityName}</p>
                        {item.entityArtist && <p className="text-[10px] text-muted-foreground truncate">{item.entityArtist}</p>}
                      </div>
                    </div>
                  ))}
                  {tierItems.length === 0 && <span className="text-xs text-muted-foreground/20 px-2">Empty</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ==================== VIEW MODE ====================
  if (mode === "view" && tierListId) {
    const myRanking = playItems.length > 0;

    return (
      <div>
        <div className="flex items-center justify-between mb-4">
          <button onClick={onClose} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div className="flex items-center gap-2">
            {isOwner && (
              <button
                onClick={() => setMode("create")}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground bg-white/[0.04] hover:bg-white/[0.06] transition-colors"
              >
                Edit Pool
              </button>
            )}
            <button
              onClick={async () => {
                setSavingToLibrary(true);
                try {
                  await fetch("/api/library/saved", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ type: "comparison", entityId: tierListId, name: title, slug: tierListId }),
                  });
                  toast.success("Saved to library");
                } catch { toast.error("Failed to save"); }
                finally { setSavingToLibrary(false); }
              }}
              disabled={savingToLibrary}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground bg-white/[0.04] hover:bg-white/[0.06] transition-colors"
            >
              <Bookmark className="h-3.5 w-3.5" />
              Save
            </button>
            <button
              onClick={() => {
                if (!myPlayLoaded) setPlayItems([]);
                setMode("play");
              }}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-accent text-white hover:bg-accent/90 transition-colors"
            >
              <Play className="h-3.5 w-3.5" />
              {myPlayLoaded ? "Edit Ranking" : "Play"}
            </button>
          </div>
        </div>

        <div className="mb-4">
          <h3 className="text-lg font-bold">{title}</h3>
          {description && <p className="text-sm text-muted-foreground mt-0.5">{description}</p>}
          <p className="text-xs text-muted-foreground/60 mt-1">
            by {ownerName ?? "someone"} &middot; {pool.length} items &middot; {playCount} {playCount === 1 ? "ranking" : "rankings"}
          </p>
        </div>

        {/* Item Pool */}
        <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-3 mb-5">
          <p className="text-xs font-medium text-muted-foreground mb-2">Item Pool ({pool.length})</p>
          <div className="flex flex-wrap gap-1.5">
            {pool.map(item => (
              <div key={item.entityId} className="flex items-center gap-2 rounded-md bg-white/[0.04] border border-white/[0.06] px-2 py-1.5">
                {item.entityImage ? (
                  <img src={item.entityImage} alt="" className="h-8 w-8 rounded object-cover ring-1 ring-white/10" />
                ) : (
                  <div className="h-8 w-8 rounded bg-white/[0.04]" />
                )}
                <div className="min-w-0 max-w-[100px]">
                  <p className="text-xs font-medium truncate">{item.entityName}</p>
                  {item.entityArtist && <p className="text-[10px] text-muted-foreground truncate">{item.entityArtist}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* My ranking */}
        {myRanking && (
          <div className="mb-5">
            <h4 className="text-sm font-medium mb-2">Your Ranking</h4>
            <div className="space-y-2">
              {tierDefs.map(td => {
                const tierItems = playItems.filter(i => i.tier === td.name);
                if (tierItems.length === 0) return null;
                return (
                  <div key={td.name} className="flex gap-2">
                    <div className={`w-12 shrink-0 flex items-center justify-center rounded-lg border font-bold ${getTierClasses(td.color)}`}>
                      {td.name}
                    </div>
                    <div className="flex-1 min-h-[44px] rounded-lg border border-white/[0.06] bg-white/[0.01] p-1.5 flex flex-wrap gap-1.5 items-center">
                      {tierItems.map(item => (
                        <div key={item.entityId} className="flex items-center gap-2 rounded-md bg-white/[0.04] border border-white/[0.06] px-2 py-1">
                          {item.entityImage ? (
                            <img src={item.entityImage} alt="" className="h-7 w-7 rounded object-cover ring-1 ring-white/10" />
                          ) : (
                            <div className="h-7 w-7 rounded bg-white/[0.04]" />
                          )}
                          <div className="min-w-0 max-w-[100px]">
                            <p className="text-[11px] font-medium truncate">{item.entityName}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Other rankings */}
        {otherPlays.length > 0 && (
          <div>
            <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              All Rankings ({otherPlays.length})
            </h4>
            <div className="grid gap-2 sm:grid-cols-2">
              {otherPlays.map(play => (
                <button
                  key={play.id}
                  onClick={() => setViewingPlay(play)}
                  className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] hover:bg-white/[0.04] transition-colors text-left"
                >
                  {play.user.image && <img src={play.user.image} alt="" className="h-8 w-8 rounded-full ring-1 ring-white/10" referrerPolicy="no-referrer" />}
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">
                      {play.user.id === session?.user?.id ? "You" : play.user.name ?? "Anonymous"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {Object.entries(play.tiers).reduce((sum, [, items]) => sum + (items as TierItem[]).length, 0)} items ranked
                    </p>
                  </div>
                  <Eye className="h-4 w-4 text-muted-foreground/40 ml-auto" />
                </button>
              ))}
            </div>
          </div>
        )}

        {!myRanking && otherPlays.length === 0 && (
          <div className="text-center py-8">
            <p className="text-sm text-muted-foreground">No rankings yet. Be the first to play!</p>
            <button
              onClick={() => setMode("play")}
              className="mt-3 flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-accent text-white hover:bg-accent/90 transition-colors mx-auto"
            >
              <Play className="h-4 w-4" />
              Play Now
            </button>
          </div>
        )}
      </div>
    );
  }

  // ==================== PLAY MODE ====================
  if (mode === "play" && tierListId) {
    const unranked = pool.filter(p => !playItems.some(pi => pi.entityId === p.entityId));

    return (
      <div>
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => myPlayLoaded ? setMode("view") : onClose()} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
        </div>

        <div className="mb-4">
          <h3 className="text-lg font-bold">{title}</h3>
          {description && <p className="text-sm text-muted-foreground mt-0.5">{description}</p>}
          <p className="text-xs text-muted-foreground/60 mt-1">
            Rank these items into tiers
          </p>
        </div>

        {/* Unranked pool */}
        {unranked.length > 0 && (
          <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-3 mb-4">
            <p className="text-xs font-medium text-muted-foreground mb-2">Unranked ({unranked.length})</p>
            <div className="flex flex-wrap gap-1.5">
              {unranked.map(item => (
                <div key={item.entityId} className="group flex items-center gap-2 rounded-md bg-white/[0.04] border border-white/[0.06] px-2 py-1.5 hover:bg-white/[0.06] transition-colors">
                  {item.entityImage ? (
                    <img src={item.entityImage} alt="" className="h-8 w-8 rounded object-cover ring-1 ring-white/10" />
                  ) : (
                    <div className="h-8 w-8 rounded bg-white/[0.04]" />
                  )}
                  <div className="min-w-0 max-w-[100px]">
                    <p className="text-xs font-medium truncate">{item.entityName}</p>
                    {item.entityArtist && <p className="text-[10px] text-muted-foreground truncate">{item.entityArtist}</p>}
                  </div>
                  <select
                    value=""
                    onChange={e => { if (e.target.value) movePlayItem(item.entityId, e.target.value); }}
                    className="bg-transparent text-xs text-accent cursor-pointer outline-none"
                  >
                    <option value="">+</option>
                    {tierDefs.map(t => <option key={t.name} value={t.name}>{t.name}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tier rows */}
        <div className="space-y-2 mb-6">
          {tierDefs.map(td => {
            const tierItems = playItems.filter(i => i.tier === td.name);
            return (
              <div key={td.name} className="flex gap-2">
                <div className={`w-14 shrink-0 flex items-center justify-center rounded-lg border font-bold text-lg ${getTierClasses(td.color)}`}>
                  {td.name}
                </div>
                <div className="flex-1 min-h-[52px] rounded-lg border border-white/[0.06] bg-white/[0.01] p-1.5 flex flex-wrap gap-1.5 items-center">
                  {tierItems.map(item => (
                    <div key={item.entityId} className="group relative flex items-center gap-2 rounded-md bg-white/[0.04] border border-white/[0.06] px-2 py-1.5 hover:bg-white/[0.06] transition-colors">
                      {item.entityImage ? (
                        <img src={item.entityImage} alt="" className="h-8 w-8 rounded object-cover ring-1 ring-white/10" />
                      ) : (
                        <div className="h-8 w-8 rounded bg-white/[0.04]" />
                      )}
                      <div className="min-w-0 max-w-[120px]">
                        <p className="text-xs font-medium truncate">{item.entityName}</p>
                        {item.entityArtist && <p className="text-[10px] text-muted-foreground truncate">{item.entityArtist}</p>}
                      </div>
                      <div className="hidden group-hover:flex items-center gap-0.5 ml-1">
                        <select
                          value={td.name}
                          onChange={e => movePlayItem(item.entityId, e.target.value)}
                          className="bg-transparent text-xs text-muted-foreground cursor-pointer outline-none"
                        >
                          {tierDefs.map(t => <option key={t.name} value={t.name}>{t.name}</option>)}
                        </select>
                        <button onClick={() => removePlayItem(item.entityId)} className="p-0.5 text-muted-foreground/40 hover:text-red-400">
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {tierItems.length === 0 && <span className="text-xs text-muted-foreground/20 px-2">Drop items here</span>}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end gap-2">
          <button onClick={() => myPlayLoaded ? setMode("view") : onClose()} className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors rounded-lg">
            Cancel
          </button>
          <button
            onClick={savePlay}
            disabled={saving || playItems.length === 0}
            className="flex items-center gap-2 px-5 py-2 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent/90 disabled:opacity-50 transition-colors active:scale-95"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : myPlayLoaded ? "Update Ranking" : "Save Ranking"}
          </button>
        </div>
      </div>
    );
  }

  // ==================== CREATE MODE ====================
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <button onClick={onClose} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        {tierListId && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMode("view")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground bg-white/[0.04] hover:bg-white/[0.06] transition-colors"
            >
              <Eye className="h-3.5 w-3.5" />
              View Rankings
            </button>
          </div>
        )}
      </div>

      <div className="space-y-4 mb-6">
        <input
          type="text"
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="Tier list title..."
          className="w-full text-lg font-bold bg-transparent border-none outline-none placeholder:text-muted-foreground/30"
        />
        <input
          type="text"
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Description (optional)"
          className="w-full text-sm bg-transparent border-none outline-none text-muted-foreground placeholder:text-muted-foreground/30"
        />
        {!tierListId && (
          <div className="flex gap-2">
            {(["track", "release", "artist", "playlist"] as const).map(t => (
              <button
                key={t}
                onClick={() => { setEntityType(t); setPool([]); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                  entityType === t ? "bg-accent/20 text-accent" : "bg-white/[0.04] text-muted-foreground hover:text-foreground"
                }`}
              >
                {t}s
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tier definitions */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-medium">Tiers ({tierDefs.length})</p>
          <button
            onClick={() => setTierDefs(prev => [...prev, { name: "", color: TIER_COLOR_OPTIONS[prev.length % TIER_COLOR_OPTIONS.length].id }])}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-accent hover:bg-accent/10 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Tier
          </button>
        </div>
        <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-3 space-y-2">
          {tierDefs.map((td, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <GripVertical className="h-4 w-4 text-muted-foreground/30 shrink-0" />
              <div className={`w-10 h-10 shrink-0 flex items-center justify-center rounded-lg border font-bold text-sm ${getTierClasses(td.color)}`}>
                {td.name || "?"}
              </div>
              <input
                type="text"
                value={td.name}
                onChange={e => {
                  const val = e.target.value.toUpperCase().slice(0, 4);
                  setTierDefs(prev => prev.map((t, i) => i === idx ? { ...t, name: val } : t));
                }}
                placeholder="Name"
                className="w-20 px-2 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06] text-sm font-bold text-center focus:outline-none focus:ring-1 focus:ring-accent/50"
              />
              <div className="flex gap-1">
                {TIER_COLOR_OPTIONS.map(c => (
                  <button
                    key={c.id}
                    onClick={() => setTierDefs(prev => prev.map((t, i) => i === idx ? { ...t, color: c.id } : t))}
                    className={`w-5 h-5 rounded-full ${c.dot} transition-all ${td.color === c.id ? "ring-2 ring-white/60 scale-110" : "opacity-40 hover:opacity-70"}`}
                  />
                ))}
              </div>
              {tierDefs.length > 2 && (
                <button
                  onClick={() => setTierDefs(prev => prev.filter((_, i) => i !== idx))}
                  className="p-1 text-muted-foreground/30 hover:text-red-400 transition-colors ml-auto"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
          <button
            onClick={() => setTierDefs([...DEFAULT_TIERS])}
            className="text-xs text-muted-foreground/40 hover:text-muted-foreground transition-colors mt-1"
          >
            Reset to default (S/A/B/C/D/F)
          </button>
        </div>
      </div>

      {/* Pool items */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-medium">Item Pool ({pool.length})</p>
          <button
            onClick={() => setShowSearch(!showSearch)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-accent hover:bg-accent/10 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Items
          </button>
        </div>

        {pool.length === 0 ? (
          <div className="rounded-xl bg-white/[0.02] border border-dashed border-white/[0.1] p-8 text-center">
            <p className="text-sm text-muted-foreground">
              Add items that players will rank into tiers
            </p>
            <button
              onClick={() => setShowSearch(true)}
              className="mt-3 flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-accent text-white hover:bg-accent/90 transition-colors mx-auto"
            >
              <Search className="h-4 w-4" />
              Search {entityType}s
            </button>
          </div>
        ) : (
          <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-3">
            <div className="flex flex-wrap gap-1.5">
              {pool.map(item => (
                <div key={item.entityId} className="group flex items-center gap-2 rounded-md bg-white/[0.04] border border-white/[0.06] px-2 py-1.5 hover:bg-white/[0.06] transition-colors">
                  {item.entityImage ? (
                    <img src={item.entityImage} alt="" className="h-8 w-8 rounded object-cover ring-1 ring-white/10" />
                  ) : (
                    <div className="h-8 w-8 rounded bg-white/[0.04]" />
                  )}
                  <div className="min-w-0 max-w-[100px]">
                    <p className="text-xs font-medium truncate">{item.entityName}</p>
                    {item.entityArtist && <p className="text-[10px] text-muted-foreground truncate">{item.entityArtist}</p>}
                  </div>
                  <button onClick={() => removeFromPool(item.entityId)} className="p-0.5 text-muted-foreground/40 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Search panel */}
      {showSearch && (
        <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-4 mb-6">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium">Search {entityType}s to add</span>
            <button onClick={() => { setShowSearch(false); setSearchQuery(""); setSearchResults([]); }} className="text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); doSearch(e.target.value); }}
              placeholder={`Search ${entityType}s...`}
              className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-accent/50"
              autoFocus
            />
          </div>
          {searchResults.length > 0 && (
            <div className="mt-2 rounded-lg border border-white/[0.06] overflow-hidden max-h-48 overflow-y-auto">
              {searchResults.map(r => (
                <button
                  key={r.id}
                  onClick={() => addToPool(r)}
                  className="flex items-center gap-3 w-full px-3 py-2.5 text-left hover:bg-white/[0.04] transition-colors"
                >
                  {r.image ? (
                    <img src={r.image} alt="" className="h-9 w-9 rounded-md object-cover ring-1 ring-white/10" />
                  ) : (
                    <div className="h-9 w-9 rounded-md bg-white/[0.04]" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm text-foreground truncate">{r.name}</p>
                    {r.artist && <p className="text-xs text-muted-foreground truncate">{r.artist}</p>}
                  </div>
                  {pool.some(i => i.entityId === r.id) && (
                    <span className="text-xs text-muted-foreground/40 ml-auto">Added</span>
                  )}
                </button>
              ))}
            </div>
          )}
          {searching && <p className="text-xs text-muted-foreground mt-2">Searching...</p>}
        </div>
      )}

      <div className="flex justify-end gap-2">
        <button onClick={onClose} className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors rounded-lg">
          Cancel
        </button>
        <button
          onClick={savePool}
          disabled={saving || !title.trim() || pool.length === 0}
          className="flex items-center gap-2 px-5 py-2 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent/90 disabled:opacity-50 transition-colors active:scale-95"
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : tierListId ? "Update Pool" : "Create Tier List"}
        </button>
      </div>
    </div>
  );
}
