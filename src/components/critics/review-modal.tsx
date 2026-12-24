"use client";

import { useState, useCallback } from "react";
import { X, Star, Search, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

type Review = {
  id: string;
  entityType: string;
  entityId: string;
  entityName?: string;
  entityImage?: string;
  title: string;
  body: string;
  rating: number;
  spoiler: boolean;
};

type SearchResult = {
  id: string;
  name: string;
  image?: string;
  artist?: string;
  type: string;
};

type Props = {
  review?: Review | null;
  prefill?: { entityType: string; entityId: string; entityName: string; entityImage?: string };
  onClose: () => void;
  onSaved: () => void;
};

export default function ReviewModal({ review, prefill, onClose, onSaved }: Props) {
  const [title, setTitle] = useState(review?.title ?? "");
  const [body, setBody] = useState(review?.body ?? "");
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [spoiler, setSpoiler] = useState(review?.spoiler ?? false);
  const [saving, setSaving] = useState(false);

  const [entityType, setEntityType] = useState(review?.entityType ?? prefill?.entityType ?? "track");
  const [entityId, setEntityId] = useState(review?.entityId ?? prefill?.entityId ?? "");
  const [entityName, setEntityName] = useState(review?.entityName ?? prefill?.entityName ?? "");
  const [entityImage, setEntityImage] = useState(review?.entityImage ?? prefill?.entityImage ?? "");

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [showSearch, setShowSearch] = useState(!review && !prefill);

  const doSearch = useCallback(async (q: string, type: string) => {
    if (q.length < 2) { setSearchResults([]); return; }
    setSearching(true);
    try {
      const res = await fetch(`/api/music/search?q=${encodeURIComponent(q)}&type=${type}&limit=8`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setSearchResults(
        (data.results ?? data.tracks ?? data.artists ?? data.releases ?? data.playlists ?? []).map((r: Record<string, unknown>) => ({
          id: r.id as string,
          name: (r.name ?? r.title) as string,
          image: r.image as string | undefined,
          artist: (r.artist ?? r.artistName) as string | undefined,
          type,
        }))
      );
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  }, []);

  const selectEntity = (r: SearchResult) => {
    setEntityId(r.id);
    setEntityName(r.name);
    setEntityImage(r.image ?? "");
    setShowSearch(false);
    setSearchQuery("");
    setSearchResults([]);
  };

  const save = async () => {
    if (!title.trim()) { toast.error("Title is required"); return; }
    if (!body.trim()) { toast.error("Review body is required"); return; }
    if (rating === 0) { toast.error("Select a rating"); return; }
    if (!entityId) { toast.error("Select something to review"); return; }
    setSaving(true);
    try {
      const url = review ? `/api/critics/reviews/${review.id}` : "/api/critics/reviews";
      const res = await fetch(url, {
        method: review ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entityType, entityId, title: title.trim(), body: body.trim(), rating, spoiler }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Failed to save");
      }
      toast.success(review ? "Review updated" : "Review published");
      onSaved();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save review");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-2xl bg-surface border border-white/[0.08] shadow-2xl max-h-[85vh] overflow-y-auto">
        <div className="sticky top-0 flex items-center justify-between px-5 py-4 border-b border-white/[0.06] bg-surface/95 backdrop-blur-xl z-10">
          <h2 className="text-base font-semibold">{review ? "Edit Review" : "Write a Review"}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-white/[0.04] transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {showSearch ? (
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-2 block">What are you reviewing?</label>
              <div className="flex gap-2 mb-3">
                {(["track", "release", "artist", "playlist"] as const).map(t => (
                  <button
                    key={t}
                    onClick={() => { setEntityType(t); if (searchQuery) doSearch(searchQuery, t); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                      entityType === t ? "bg-accent/20 text-accent" : "bg-white/[0.04] text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => { setSearchQuery(e.target.value); doSearch(e.target.value, entityType); }}
                  placeholder={`Search for a ${entityType}...`}
                  className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-accent/50"
                  autoFocus
                />
              </div>
              {searchResults.length > 0 && (
                <div className="mt-2 rounded-lg border border-white/[0.06] overflow-hidden max-h-48 overflow-y-auto">
                  {searchResults.map(r => (
                    <button
                      key={r.id}
                      onClick={() => selectEntity(r)}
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
          ) : entityName ? (
            <div className="flex items-center gap-3 p-3 rounded-lg bg-white/[0.03] border border-white/[0.06]">
              {entityImage ? (
                <img src={entityImage} alt="" className="h-10 w-10 rounded-md object-cover ring-1 ring-white/10" />
              ) : (
                <div className="h-10 w-10 rounded-md bg-white/[0.04]" />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{entityName}</p>
                <p className="text-xs text-muted-foreground capitalize">{entityType}</p>
              </div>
              {!review && (
                <button onClick={() => setShowSearch(true)} className="text-xs text-accent hover:underline">Change</button>
              )}
            </div>
          ) : null}

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-2 block">Rating</label>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map(v => (
                <button
                  key={v}
                  onClick={() => setRating(v === rating ? 0 : v)}
                  onMouseEnter={() => setHover(v)}
                  onMouseLeave={() => setHover(0)}
                  className={`p-1 transition-all ${
                    v <= (hover || rating) ? "text-amber-400 scale-110" : "text-muted-foreground/30 hover:text-amber-400/50"
                  }`}
                >
                  <Star className={`h-6 w-6 ${v <= (hover || rating) ? "fill-amber-400" : ""}`} />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-2 block">Title</label>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Summarize your thoughts..."
              maxLength={200}
              className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-accent/50"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-2 block">Review</label>
            <textarea
              value={body}
              onChange={e => setBody(e.target.value)}
              placeholder="Share your detailed thoughts..."
              rows={6}
              className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-accent/50 resize-none"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={spoiler}
              onChange={e => setSpoiler(e.target.checked)}
              className="rounded border-white/20 bg-white/[0.04] text-accent focus:ring-accent/50"
            />
            <span className="text-sm text-muted-foreground flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" />
              Contains spoilers
            </span>
          </label>
        </div>

        <div className="sticky bottom-0 flex justify-end gap-2 px-5 py-4 border-t border-white/[0.06] bg-surface/95 backdrop-blur-xl">
          <button onClick={onClose} className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors rounded-lg">
            Cancel
          </button>
          <button
            onClick={save}
            disabled={saving || !title.trim() || !body.trim() || rating === 0 || !entityId}
            className="px-5 py-2 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors active:scale-95"
          >
            {saving ? "Saving..." : review ? "Update" : "Publish"}
          </button>
        </div>
      </div>
    </div>
  );
}
