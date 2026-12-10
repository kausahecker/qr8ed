let lastTrack = "";
let lastArtist = "";

function isYouTubeMusic() {
  return location.hostname === "music.youtube.com";
}

function getVideoPosition() {
  const video = document.querySelector("video");
  return video ? video.currentTime : 0;
}

function scrapeYTMusic() {
  const titleEl = document.querySelector(".ytmusic-player-bar .title");
  const artistEl = document.querySelector(".ytmusic-player-bar .byline a");

  if (!titleEl || !artistEl) return null;

  const track = titleEl.textContent?.trim();
  const artist = artistEl.textContent?.trim();
  if (!track || !artist) return null;

  const video = document.querySelector("video");
  const isPlaying = video && !video.paused;

  return { track, artist, album: "", isPlaying, position: getVideoPosition() };
}

function scrapeYouTube() {
  const video = document.querySelector("video");
  if (!video || video.paused) return null;

  const titleEl = document.querySelector("#title h1 yt-formatted-string") ||
    document.querySelector("h1.ytd-watch-metadata yt-formatted-string");
  const channelEl = document.querySelector("#channel-name a") ||
    document.querySelector("ytd-channel-name a");

  if (!titleEl || !channelEl) return null;

  const track = titleEl.textContent?.trim();
  const artist = channelEl.textContent?.trim()?.replace(/ - Topic$/, "");
  if (!track || !artist) return null;

  const isMusicCategory = document.querySelector('[href="https://www.youtube.com/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ"]') !== null;
  if (!isMusicCategory) return null;

  return { track, artist, album: "", isPlaying: true, position: getVideoPosition() };
}

function poll() {
  const info = isYouTubeMusic() ? scrapeYTMusic() : scrapeYouTube();
  if (!info) return;

  if (info.isPlaying && (info.track !== lastTrack || info.artist !== lastArtist)) {
    lastTrack = info.track;
    lastArtist = info.artist;
    chrome.runtime.sendMessage({
      type: "NOW_PLAYING",
      data: {
        track: info.track,
        artist: info.artist,
        album: info.album,
        source: isYouTubeMusic() ? "youtube-music" : "youtube",
      },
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
