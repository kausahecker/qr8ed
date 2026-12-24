"use client";

import { useCallback, useState } from "react";
import { ArrowLeft, Plus, Search, X, Shuffle } from "lucide-react";
import { toast } from "sonner";

type Entity = {
  id: string;
  name: string;
  image?: string;
  artist?: string;
};

type SearchResult = {
  id: string;
  name: string;
  image?: string;
  artist?: string;
};

type Props = {
  onClose: () => void;
  onSaved: () => void;
};

const SIZES = [4, 8, 16, 32] as const;

export default function BracketEditor({ onClose, onSaved }: Props) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [entityType, setEntityType] = useState("track");
  const [size, setSize] = useState<number>(8);
  const [entities, setEntities] = useState<Entity[]>([]);
  const [saving, setSaving] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const doSearch = useCallback(async (q: string) => {
    if (q.length < 2) { setSearchResults([]); return; }
    setSearching(true);
    try {
      const res = await fetch(`/api/music/search?q=${encodeURIComponent(q)}&type=${entityType}&limit=10`);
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

  const addEntity = (result: SearchResult) => {
    if (entities.some(e => e.id === result.id)) {
      toast.error("Already added");
      return;
    }
    if (entities.length >= size) {
      toast.error(`Maximum ${size} participants`);
      return;
    }
    setEntities(prev => [...prev, result]);
    setSearchQuery("");
    setSearchResults([]);
  };

  const removeEntity = (id: string) => {
    setEntities(prev => prev.filter(e => e.id !== id));
  };

  const save = async () => {
    if (!title.trim()) { toast.error("Title is required"); return; }
    if (entities.length < size) { toast.error(`Need exactly ${size} participants (have ${entities.length})`); return; }
    setSaving(true);
    try {
      const res = await fetch("/api/critics/brackets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          entityType,
          size,
          entities: entities.map(e => ({ id: e.id, name: e.name, image: e.image })),
        }),
      });
      if (!res.ok) throw new Error();
      toast.success("Bracket created");
      onSaved();
    } catch {
      toast.error("Failed to create bracket");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <button onClick={onClose} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4">
        <ArrowLeft className="h-4 w-4" />
        Back to brackets
      </button>

      <div className="space-y-4 mb-6">
        <input
          type="text"
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="Bracket title..."
          className="w-full text-lg font-bold bg-transparent border-none outline-none placeholder:text-muted-foreground/30"
        />
        <input
          type="text"
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Description (optional)"
          className="w-full text-sm bg-transparent border-none outline-none text-muted-foreground placeholder:text-muted-foreground/30"
        />
        <div className="flex items-center gap-4">
          <div className="flex gap-2">
            {(["track", "release", "artist"] as const).map(t => (
              <button
                key={t}
                onClick={() => { setEntityType(t); setEntities([]); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                  entityType === t ? "bg-accent/20 text-accent" : "bg-white/[0.04] text-muted-foreground hover:text-foreground"
                }`}
              >
                {t}s
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            {SIZES.map(s => (
              <button
                key={s}
                onClick={() => { setSize(s); if (entities.length > s) setEntities(prev => prev.slice(0, s)); }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  size === s ? "bg-accent/20 text-accent" : "bg-white/[0.04] text-muted-foreground hover:text-foreground"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-5">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-medium text-muted-foreground">
            Participants ({entities.length}/{size})
          </span>
        </div>

        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => { setSearchQuery(e.target.value); doSearch(e.target.value); }}
            placeholder={`Search ${entityType}s to add...`}
            className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-accent/50"
          />
        </div>

        {searchResults.length > 0 && (
          <div className="rounded-lg border border-white/[0.06] overflow-hidden max-h-48 overflow-y-auto mb-4">
            {searchResults.map(r => (
              <button
                key={r.id}
                onClick={() => addEntity(r)}
                disabled={entities.some(e => e.id === r.id) || entities.length >= size}
                className="flex items-center gap-3 w-full px-3 py-2.5 text-left hover:bg-white/[0.04] transition-colors disabled:opacity-30"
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

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {entities.map((e, i) => (
            <div key={e.id} className="flex items-center gap-2 p-2 rounded-lg bg-white/[0.03] border border-white/[0.06] group">
              <span className="text-xs text-muted-foreground/30 w-4 text-center shrink-0">{i + 1}</span>
              {e.image ? (
                <img src={e.image} alt="" className="h-8 w-8 rounded object-cover ring-1 ring-white/10 shrink-0" />
              ) : (
                <div className="h-8 w-8 rounded bg-white/[0.04] shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium truncate">{e.name}</p>
                {e.artist && <p className="text-[10px] text-muted-foreground truncate">{e.artist}</p>}
              </div>
              <button
                onClick={() => removeEntity(e.id)}
                className="p-0.5 text-transparent group-hover:text-muted-foreground/40 hover:!text-red-400 transition-colors shrink-0"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
          {Array.from({ length: size - entities.length }).map((_, i) => (
            <div key={`empty-${i}`} className="flex items-center justify-center p-2 rounded-lg border border-dashed border-white/[0.06] min-h-[52px]">
              <span className="text-xs text-muted-foreground/20">Slot {entities.length + i + 1}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <button onClick={onClose} className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors rounded-lg">
          Cancel
        </button>
        <button
          onClick={save}
          disabled={saving || !title.trim() || entities.length !== size}
          className="flex items-center gap-2 px-5 py-2 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent/90 disabled:opacity-50 transition-colors active:scale-95"
        >
          {saving ? "Creating..." : "Create Bracket"}
        </button>
      </div>
    </div>
  );
}
