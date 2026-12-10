chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

const SCROBBLE_URL = "https://qr8ed.vercel.app/api/scrobble";
const MIN_SCROBBLE_MS = 30_000;

let lastScrobble = { track: "", artist: "", time: 0 };
let currentTrack = { track: "", artist: "", album: "", started: 0, source: "" };

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "GET_COOKIES") {
    chrome.cookies.getAll({ domain: "qr8ed.vercel.app" }, (cookies) => {
      sendResponse(cookies.map((c) => `${c.name}=${c.value}`).join("; "));
    });
    return true;
  }

  if (msg.type === "NOW_PLAYING" && msg.data?.track && msg.data?.artist) {
    const { track, artist, album, source } = msg.data;

    if (track !== currentTrack.track || artist !== currentTrack.artist) {
      maybeScrobble(currentTrack);
      currentTrack = { track, artist, album: album || "", started: Date.now(), source };
    }

    broadcastToTabs(msg, sender.tab?.id);
  }

  if (msg.type === "PLAYBACK_STOPPED") {
    maybeScrobble(currentTrack);
    currentTrack = { track: "", artist: "", album: "", started: 0, source: "" };
    broadcastToTabs(msg, sender.tab?.id);
  }

  if (msg.type === "POSITION_UPDATE") {
    broadcastToTabs(msg, sender.tab?.id);
  }
});

function broadcastToTabs(msg, senderTabId) {
  chrome.tabs.query({}, (tabs) => {
    for (const tab of tabs) {
      const url = tab.url || "";
      if (
        url.includes("open.spotify.com") ||
        url.includes("music.youtube.com") ||
        url.includes("youtube.com")
      ) {
        chrome.tabs.sendMessage(tab.id, msg).catch(() => {});
      }
    }
  });
}

function maybeScrobble(info) {
  if (!info.track || !info.artist || !info.started) return;

  const listened = Date.now() - info.started;
  if (listened < MIN_SCROBBLE_MS) return;

  const now = Date.now();
  if (
    info.track === lastScrobble.track &&
    info.artist === lastScrobble.artist &&
    now - lastScrobble.time < 60_000
  ) {
    return;
  }

  lastScrobble = { track: info.track, artist: info.artist, time: now };

  chrome.cookies.getAll({ domain: "qr8ed.vercel.app" }, (cookies) => {
    const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");

    fetch(SCROBBLE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader,
      },
      credentials: "include",
      body: JSON.stringify({
        track: info.track,
        artist: info.artist,
        album: info.album,
        source: info.source || "extension",
        timestamp: new Date(info.started).toISOString(),
      }),
    }).catch(() => {});
  });
}

chrome.alarms.create("scrobble-check", { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "scrobble-check" && currentTrack.track) {
    maybeScrobble(currentTrack);
  }
});
