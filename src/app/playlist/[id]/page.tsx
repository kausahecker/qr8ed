import { Suspense } from "react";
import PlaylistContent from "./playlist-content";

export const instant = false;

export default function PlaylistPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-accent" />
        </div>
      }
    >
      <PlaylistContent />
    </Suspense>
  );
}
