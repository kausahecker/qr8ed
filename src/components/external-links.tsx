import { ExternalLink } from "lucide-react";

type ExternalLinkItem = {
  name: string;
  url: string;
  color: string;
  bg: string;
};

const SERVICE_COLORS: Record<string, { color: string; bg: string }> = {
  Spotify: { color: "#1DB954", bg: "#1DB95420" },
  "Apple Music": { color: "#FC3C44", bg: "#FC3C4420" },
  Deezer: { color: "#A238FF", bg: "#A238FF20" },
  Genius: { color: "#FFFF64", bg: "#FFFF6420" },
};

export function buildExternalLinks(
  urls: { spotifyUrl?: string | null; itunesUrl?: string | null; deezerUrl?: string | null; geniusUrl?: string | null },
): ExternalLinkItem[] {
  return [
    urls.spotifyUrl && { name: "Spotify", url: urls.spotifyUrl, ...SERVICE_COLORS.Spotify },
    urls.itunesUrl && { name: "Apple Music", url: urls.itunesUrl, ...SERVICE_COLORS["Apple Music"] },
    urls.deezerUrl && { name: "Deezer", url: urls.deezerUrl, ...SERVICE_COLORS.Deezer },
    urls.geniusUrl && { name: "Genius", url: urls.geniusUrl, ...SERVICE_COLORS.Genius },
  ].filter(Boolean) as ExternalLinkItem[];
}

export default function ExternalLinks({ links, className }: { links: ExternalLinkItem[]; className?: string }) {
  if (links.length === 0) return null;

  return (
    <div className={className}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted mb-3">Available on</p>
      <div className="flex flex-wrap gap-2">
        {links.map((link) => (
          <a
            key={link.name}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all hover:scale-105 active:scale-95 press"
            style={{ backgroundColor: link.bg, color: link.color, border: `1px solid ${link.color}30` }}
          >
            {link.name}
            <ExternalLink className="h-3 w-3 opacity-60" />
          </a>
        ))}
      </div>
    </div>
  );
}
