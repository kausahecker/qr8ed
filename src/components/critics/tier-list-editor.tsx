"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { ArrowLeft, Plus, Search, X, Save, Bookmark, Play, Users, Eye } from "lucide-react";
import { toast } from "sonner";

type TierItem = {
  id?: string;
  tier: string;
  entityId: string;
  entityName: string;
  entityImage?: string;
  entityArtist?: string;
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

const TIERS = ["S", "A", "B", "C", "D", "F"] as const;
const TIER_COLORS: Record<string, string> = {
  S: "bg-red-500/20 border-red-500/30 text-red-400",
  A: "bg-orange-500/20 border-orange-500/30 text-orange-400",
  B: "bg-yellow-500/20 border-yellow-500/30 text-yellow-400",
  C: "bg-green-500/20 border-green-500/30 text-green-400",
  D: "bg-blue-500/20 border-blue-500/30 text-blue-400",
  F: "bg-purple-500/20 border-purple-500/30 text-purple-400",
};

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
  const [items, setItems] = useState<TierItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(!!tierListId);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [ownerName, setOwnerName] = useState<string | null>(null);

  const [mode, setMode] = useState<"edit" | "play" | "view">("edit");
  const [poolItems, setPoolItems] = useState<TierItem[]>([]);
  const [playItems, setPlayItems] = useState<TierItem[]>([]);
  const [myPlayLoaded, setMyPlayLoaded] = useState(false);

  const [otherPlays, setOtherPlays] = useState<PlayData[]>([]);
  const [viewingPlay, setViewingPlay] = useState<PlayData | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [addToTier, setAddToTier] = useState<string | null>(null);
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

        const allItems: TierItem[] = [];
        for (const tier of TIERS) {
          const tierItems = (data.tiers?.[tier] ?? []) as TierItem[];
          tierItems.forEach((item, i) => allItems.push({ ...item, tier, position: i }));
        }
        setItems(allItems);

        const pool = allItems.map(i => ({ ...i, tier: "pool", position: 0 }));
        setPoolItems(pool);

        if (data.userId !== session?.user?.id) {
          setMode("play");
          const playRes = await fetch(`/api/critics/tier-lists/${tierListId}/play`);
          if (playRes.ok) {
            const playData = await playRes.json();
            if (playData.play) {
              const loaded: TierItem[] = [];
              for (const tier of TIERS) {
                const tierItems = (playData.play.tiers?.[tier] ?? []) as TierItem[];
                tierItems.forEach((item, i) => loaded.push({ ...item, tier, position: i }));
              }
              setPlayItems(loaded);
              setMyPlayLoaded(true);
            }
          }
        }

        const playsRes = await fetch(`/api/critics/tier-lists/${tierListId}/plays?limit=10`);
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

  const addItem = (tier: string, result: SearchResult) => {
    if (items.some(i => i.entityId === result.id)) {
      toast.error("Already in this tier list");
      return;
    }
    const tierItems = items.filter(i => i.tier === tier);
    setItems(prev => [...prev, {
      tier,
      entityId: result.id,
      entityName: result.name,
      entityImage: result.image,
      entityArtist: result.artist,
      position: tierItems.length,
    }]);
    setSearchQuery("");
    setSearchResults([]);
    setAddToTier(null);
  };

  const removeItem = (entityId: string) => {
    setItems(prev => prev.filter(i => i.entityId !== entityId));
  };

  const moveItem = (entityId: string, newTier: string) => {
    setItems(prev => prev.map(i =>
      i.entityId === entityId
        ? { ...i, tier: newTier, position: prev.filter(x => x.tier === newTier).length }
        : i
    ));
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
      const poolItem = poolItems.find(i => i.entityId === entityId);
      if (!poolItem) return prev;
      return [...prev, { ...poolItem, tier: newTier, position: prev.filter(x => x.tier === newTier).length }];
    });
  };

  const removePlayItem = (entityId: string) => {
    setPlayItems(prev => prev.filter(i => i.entityId !== entityId));
  };

  const save = async () => {
    if (!title.trim()) { toast.error("Title is required"); return; }
    if (items.length === 0) { toast.error("Add at least one item"); return; }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        entityType,
        items: items.map((i, idx) => ({
          tier: i.tier,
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
      toast.success(tierListId ? "Tier list updated" : "Tier list created");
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
          {TIERS.map(tier => {
            const tierItems = viewingPlay.tiers[tier] ?? [];
            return (
              <div key={tier} className="flex gap-2">
                <div className={`w-14 shrink-0 flex items-center justify-center rounded-lg border font-bold text-lg ${TIER_COLORS[tier]}`}>
                  {tier}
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

  if (mode === "play" && tierListId) {
    const unranked = poolItems.filter(p => !playItems.some(pi => pi.entityId === p.entityId));

    return (
      <div>
        <div className="flex items-center justify-between mb-4">
          <button onClick={onClose} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMode("view")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground bg-white/[0.04] hover:bg-white/[0.06] transition-colors"
            >
              <Eye className="h-3.5 w-3.5" />
              View Original
            </button>
            {otherPlays.length > 0 && (
              <button
                onClick={() => setMode("view")}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground bg-white/[0.04] hover:bg-white/[0.06] transition-colors"
              >
                <Users className="h-3.5 w-3.5" />
                {otherPlays.length} Rankings
              </button>
            )}
          </div>
        </div>

        <div className="mb-4">
          <h3 className="text-lg font-bold">{title}</h3>
          {description && <p className="text-sm text-muted-foreground mt-0.5">{description}</p>}
          <p className="text-xs text-muted-foreground/60 mt-1">
            Created by {ownerName ?? "someone"} &middot; Drag items into tiers to create your ranking
          </p>
        </div>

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
                    {TIERS.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2 mb-6">
          {TIERS.map(tier => {
            const tierItems = playItems.filter(i => i.tier === tier);
            return (
              <div key={tier} className="flex gap-2">
                <div className={`w-14 shrink-0 flex items-center justify-center rounded-lg border font-bold text-lg ${TIER_COLORS[tier]}`}>
                  {tier}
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
                          value={tier}
                          onChange={e => movePlayItem(item.entityId, e.target.value)}
                          className="bg-transparent text-xs text-muted-foreground cursor-pointer outline-none"
                        >
                          {TIERS.map(t => <option key={t} value={t}>{t}</option>)}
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
          <button onClick={onClose} className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors rounded-lg">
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

  if (mode === "view" && tierListId) {
    return (
      <div>
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => setMode(isOwner ? "edit" : "play")} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" />
            {isOwner ? "Back to editing" : "Back to playing"}
          </button>
          <div className="flex items-center gap-2">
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
              Save to Library
            </button>
            {!isOwner && (
              <button
                onClick={() => setMode("play")}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-accent text-white hover:bg-accent/90 transition-colors"
              >
                <Play className="h-3.5 w-3.5" />
                Play
              </button>
            )}
          </div>
        </div>

        <div className="mb-4">
          <h3 className="text-lg font-bold">{title}</h3>
          {description && <p className="text-sm text-muted-foreground mt-0.5">{description}</p>}
          <p className="text-xs text-muted-foreground/60 mt-1">by {ownerName ?? "someone"} &middot; {items.length} items</p>
        </div>

        <h4 className="text-sm font-medium mb-2">Creator&apos;s Ranking</h4>
        <div className="space-y-2 mb-6">
          {TIERS.map(tier => {
            const tierItems = items.filter(i => i.tier === tier);
            return (
              <div key={tier} className="flex gap-2">
                <div className={`w-14 shrink-0 flex items-center justify-center rounded-lg border font-bold text-lg ${TIER_COLORS[tier]}`}>
                  {tier}
                </div>
                <div className="flex-1 min-h-[44px] rounded-lg border border-white/[0.06] bg-white/[0.01] p-1.5 flex flex-wrap gap-1.5 items-center">
                  {tierItems.map(item => (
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

        {otherPlays.length > 0 && (
          <div>
            <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              Other Rankings ({otherPlays.length})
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
                    <p className="text-sm font-medium truncate">{play.user.name ?? "Anonymous"}</p>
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
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <button onClick={onClose} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <div className="flex items-center gap-2">
          {tierListId && (
            <>
              <button
                onClick={() => setMode("view")}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground bg-white/[0.04] hover:bg-white/[0.06] transition-colors"
              >
                <Eye className="h-3.5 w-3.5" />
                View
              </button>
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
                Save to Library
              </button>
            </>
          )}
        </div>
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
                onClick={() => { setEntityType(t); setItems([]); }}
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

      <div className="space-y-2 mb-6">
        {TIERS.map(tier => {
          const tierItems = items.filter(i => i.tier === tier);
          return (
            <div key={tier} className="flex gap-2">
              <div className={`w-14 shrink-0 flex items-center justify-center rounded-lg border font-bold text-lg ${TIER_COLORS[tier]}`}>
                {tier}
              </div>
              <div className="flex-1 min-h-[52px] rounded-lg border border-white/[0.06] bg-white/[0.01] p-1.5 flex flex-wrap gap-1.5 items-center">
                {tierItems.map(item => (
                  <div
                    key={item.entityId}
                    className="group relative flex items-center gap-2 rounded-md bg-white/[0.04] border border-white/[0.06] px-2 py-1.5 hover:bg-white/[0.06] transition-colors"
                  >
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
                        value={tier}
                        onChange={e => moveItem(item.entityId, e.target.value)}
                        className="bg-transparent text-xs text-muted-foreground cursor-pointer outline-none"
                      >
                        {TIERS.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                      <button onClick={() => removeItem(item.entityId)} className="p-0.5 text-muted-foreground/40 hover:text-red-400">
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
                <button
                  onClick={() => setAddToTier(addToTier === tier ? null : tier)}
                  className="h-8 w-8 rounded-md border border-dashed border-white/[0.1] flex items-center justify-center text-muted-foreground/30 hover:text-muted-foreground hover:border-white/20 transition-colors shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {addToTier && (
        <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-4 mb-6">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium">
              Add to <span className={`font-bold ${TIER_COLORS[addToTier].split(" ").pop()}`}>{addToTier}</span> tier
            </span>
            <button onClick={() => { setAddToTier(null); setSearchQuery(""); setSearchResults([]); }} className="text-muted-foreground hover:text-foreground">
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
                  onClick={() => addItem(addToTier, r)}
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
          onClick={save}
          disabled={saving || !title.trim() || items.length === 0}
          className="flex items-center gap-2 px-5 py-2 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent/90 disabled:opacity-50 transition-colors active:scale-95"
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : tierListId ? "Update" : "Create"}
        </button>
      </div>
    </div>
  );
}
