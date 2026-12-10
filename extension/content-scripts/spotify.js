let lastTrack = "";
let lastArtist = "";

function scrapeSpotifyNowPlaying() {
  const trackEl = document.querySelector('[data-testid="context-item-info-title"]') ||
    document.querySelector('[data-testid="now-playing-widget"] a[href*="/track/"]');
  const artistEl = document.querySelector('[data-testid="context-item-info-artist"]') ||
    document.querySelector('[data-testid="now-playing-widget"] a[href*="/artist/"]');

  if (!trackEl || !artistEl) return null;

  const track = trackEl.textContent?.trim();
  const artist = artistEl.textContent?.trim();
  if (!track || !artist) return null;

  const albumEl = document.querySelector('[data-testid="now-playing-widget"] a[href*="/album/"]');
  const album = albumEl?.textContent?.trim() || "";

  const playButton = document.querySelector('[data-testid="control-button-playpause"]');
  const isPlaying = playButton?.getAttribute("aria-label")?.toLowerCase().includes("pause");

  const progressBar = document.querySelector('[data-testid="playback-progressbar"]');
  const positionEl = progressBar?.querySelector('[data-testid="current-time"]') ||
    document.querySelector('[class*="playback-bar"] [class*="elapsed"]');
  let position = 0;
  if (positionEl) {
    const parts = positionEl.textContent.trim().split(":");
    if (parts.length === 2) position = parseInt(parts[0]) * 60 + parseInt(parts[1]);
    else if (parts.length === 3) position = parseInt(parts[0]) * 3600 + parseInt(parts[1]) * 60 + parseInt(parts[2]);
  }

  return { track, artist, album, isPlaying, position };
}

function poll() {
  const info = scrapeSpotifyNowPlaying();
  if (!info) return;

  if (info.isPlaying && (info.track !== lastTrack || info.artist !== lastArtist)) {
    lastTrack = info.track;
    lastArtist = info.artist;
    chrome.runtime.sendMessage({
      type: "NOW_PLAYING",
      data: { track: info.track, artist: info.artist, album: info.album, source: "spotify-web" },
    });
  }

  if (info.isPlaying || lastTrack) {
    chrome.runtime.sendMessage({
      type: "POSITION_UPDATE",
      data: { position: info.position, isPlaying: info.isPlaying },
    });
  }

  if (!info.isPlaying && lastTrack) {
    lastTrack = "";
    lastArtist = "";
    chrome.runtime.sendMessage({ type: "PLAYBACK_STOPPED" });
  }
}

setInterval(poll, 3000);
