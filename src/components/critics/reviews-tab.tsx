"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Star, ChevronDown, Eye, EyeOff, MessageSquare, Search, X, Plus } from "lucide-react";
import { toast } from "sonner";
import ReviewModal from "./review-modal";
import ThreadPanel from "./thread-panel";

type Review = {
  id: string;
  userId: string;
  user: { id: string; name: string | null; image: string | null };
  entityType: string;
  entityId: string;
  entityName?: string;
  entityImage?: string;
  entityArtist?: string;
  title: string;
  body: string;
  rating: number;
  spoiler: boolean;
  createdAt: string;
  _count?: { threads: number };
};

type EntityFilter = { entityType: string; entityId: string } | null;

export default function ReviewsTab() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editReview, setEditReview] = useState<Review | null>(null);
  const [expandedSpoilers, setExpandedSpoilers] = useState<Set<string>>(new Set());
  const [threadReview, setThreadReview] = useState<Review | null>(null);
  const loaderRef = useRef<HTMLDivElement>(null);

  const fetchReviews = useCallback(async (append = false, cursorVal?: string) => {
    if (!append) setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "20" });
      if (cursorVal) params.set("cursor", cursorVal);
      const res = await fetch(`/api/critics/reviews?${params}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setReviews(prev => append ? [...prev, ...data.reviews] : data.reviews);
      setCursor(data.nextCursor);
      setHasMore(!!data.nextCursor);
    } catch {
      toast.error("Failed to load reviews");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchReviews(); }, [fetchReviews]);

  const toggleSpoiler = (id: string) => {
    setExpandedSpoilers(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const filtered = search
    ? reviews.filter(r =>
        r.title.toLowerCase().includes(search.toLowerCase()) ||
        r.entityName?.toLowerCase().includes(search.toLowerCase()) ||
        r.user.name?.toLowerCase().includes(search.toLowerCase())
      )
    : reviews;

  const renderStars = (rating: number, size = "h-3.5 w-3.5") =>
    [1, 2, 3, 4, 5].map(v => (
      <Star key={v} className={`${size} ${v <= rating ? "text-amber-400 fill-amber-400" : "text-muted-foreground/20"}`} />
    ));

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search reviews..."
            className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] pl-9 pr-8 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-accent/50"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <button
          onClick={() => { setEditReview(null); setShowModal(true); }}
          className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent/90 active:scale-95"
        >
          <Plus className="h-4 w-4" />
          Write Review
        </button>
      </div>

      {loading && reviews.length === 0 ? (
        <div className="flex items-center justify-center py-20">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-accent" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <Star className="h-10 w-10 text-muted-foreground/20 mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">
            {search ? "No reviews match your search" : "No reviews yet. Be the first to write one!"}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(review => (
            <div
              key={review.id}
              className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-4 hover:bg-white/[0.04] transition-colors"
            >
              <div className="flex items-start gap-3">
                {review.entityImage ? (
                  <img src={review.entityImage} alt="" className="h-12 w-12 rounded-lg object-cover ring-1 ring-white/10 shrink-0" />
                ) : (
                  <div className="h-12 w-12 rounded-lg bg-white/[0.04] flex items-center justify-center shrink-0">
                    <Star className="h-5 w-5 text-muted-foreground/30" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <div className="flex items-center gap-0.5">{renderStars(review.rating)}</div>
                    <span className="text-xs text-muted-foreground">
                      {new Date(review.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-foreground truncate">{review.title}</h3>
                  {review.entityName && (
                    <p className="text-xs text-muted-foreground truncate">
                      {review.entityName}
                      {review.entityArtist && ` — ${review.entityArtist}`}
                      <span className="ml-1.5 text-muted-foreground/50 capitalize">{review.entityType}</span>
                    </p>
                  )}
                  {review.spoiler && !expandedSpoilers.has(review.id) ? (
                    <button
                      onClick={() => toggleSpoiler(review.id)}
                      className="mt-2 flex items-center gap-1.5 text-xs text-amber-400/70 hover:text-amber-400 transition-colors"
                    >
                      <EyeOff className="h-3 w-3" />
                      Contains spoilers — click to reveal
                    </button>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap line-clamp-4">
                      {review.body}
                    </p>
                  )}
                  <div className="flex items-center gap-4 mt-3">
                    <div className="flex items-center gap-1.5">
                      {review.user.image ? (
                        <img src={review.user.image} alt="" className="h-5 w-5 rounded-full ring-1 ring-white/10" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="h-5 w-5 rounded-full bg-white/[0.06]" />
                      )}
                      <span className="text-xs text-muted-foreground">{review.user.name ?? "Anonymous"}</span>
                    </div>
                    <button
                      onClick={() => setThreadReview(review)}
                      className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <MessageSquare className="h-3 w-3" />
                      {review._count?.threads ?? 0} discussion{(review._count?.threads ?? 0) !== 1 ? "s" : ""}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
          {hasMore && (
            <div ref={loaderRef} className="flex justify-center py-4">
              <button
                onClick={() => fetchReviews(true, cursor!)}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Load more
              </button>
            </div>
          )}
        </div>
      )}

      {showModal && (
        <ReviewModal
          review={editReview}
          onClose={() => { setShowModal(false); setEditReview(null); }}
          onSaved={() => { setShowModal(false); setEditReview(null); fetchReviews(); }}
        />
      )}

      {threadReview && (
        <ThreadPanel
          parentType="review"
          parentId={threadReview.id}
          parentTitle={threadReview.title}
          onClose={() => setThreadReview(null)}
        />
      )}
    </div>
  );
}
