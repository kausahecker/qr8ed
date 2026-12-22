const API_BASE = "https://qr8ed.vercel.app";
let overlayEl = null;
let currentSlug = null;
let currentTrackData = null;
let lyricsData = null;
let annotationsData = null;
let playlistsData = null;
let playbackPosition = 0;
let isPlaying = false;
let lyricsInterval = null;
let lastPositionUpdate = 0;
let panelOpen = true;
let lyricsTab = "lyrics";
let activeAnnotation = null;

function slugify(track, artist) {
  return `${artist}-${track}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

async function getCookies() {
  return new Promise((resolve) =>
    chrome.runtime.sendMessage({ type: "GET_COOKIES" }, resolve)
  );
}

async function apiFetch(path) {
  try {
    const cookies = await getCookies();
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { Cookie: cookies || "" },
      credentials: "include",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function apiPost(path, body) {
  try {
    const cookies = await getCookies();
    const res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookies || "" },
      credentials: "include",
      body: JSON.stringify(body),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function injectStyles() {
  if (document.getElementById("qr8ed-overlay-styles")) return;
  const style = document.createElement("style");
  style.id = "qr8ed-overlay-styles";
  style.textContent = `
    @keyframes qr8ed-spin { to { transform: rotate(360deg); } }
    @keyframes qr8ed-fade-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes qr8ed-pulse { 0%, 100% { opacity: 0.6; } 50% { opacity: 1; } }

    #qr8ed-overlay {
      position: fixed;
      bottom: 90px;
      right: 16px;
      width: 340px;
      max-height: calc(100vh - 120px);
      background: #0c0a09;
      border: 1px solid #292524;
      border-radius: 16px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
      color: #e8e0d0;
      z-index: 2147483647;
      box-shadow: 0 16px 64px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.05);
      animation: qr8ed-fade-in 0.3s ease;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    #qr8ed-overlay * { box-sizing: border-box; margin: 0; padding: 0; }

    #qr8ed-overlay .qr8ed-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 14px 8px;
      border-bottom: 1px solid #1c1917;
      flex-shrink: 0;
    }

    #qr8ed-overlay .qr8ed-logo {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #b8a67e;
      text-transform: uppercase;
    }

    #qr8ed-overlay .qr8ed-close {
      background: none;
      border: none;
      color: #78716c;
      cursor: pointer;
      font-size: 18px;
      line-height: 1;
      padding: 2px 4px;
      border-radius: 4px;
    }
    #qr8ed-overlay .qr8ed-close:hover { color: #e8e0d0; background: #1c1917; }

    #qr8ed-overlay .qr8ed-hero {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 14px;
    }

    #qr8ed-overlay .qr8ed-vinyl-wrap {
      flex-shrink: 0;
      position: relative;
      width: 72px;
      height: 72px;
    }

    #qr8ed-overlay .qr8ed-vinyl {
      width: 72px;
      height: 72px;
      border-radius: 50%;
      background:
        radial-gradient(circle at center, transparent 36%, #18181b 37%, #18181b 38%, transparent 39%),
        radial-gradient(circle at center, transparent 50%, #1f1f23 50.5%, #1f1f23 51%, transparent 51.5%),
        radial-gradient(circle at center, transparent 64%, #18181b 64.5%, #18181b 65%, transparent 65.5%),
        radial-gradient(circle at center, transparent 78%, #1f1f23 78.5%, #1f1f23 79%, transparent 79.5%),
        radial-gradient(circle at center, transparent 92%, #18181b 92.5%, #18181b 93%, transparent 93.5%),
        radial-gradient(circle, #111113 98%, #09090b 100%);
      box-shadow: 0 0 0 1px #1f1f23, 0 4px 16px rgba(0,0,0,0.5);
    }
    #qr8ed-overlay .qr8ed-vinyl.spinning { animation: qr8ed-spin 8s linear infinite; }

    #qr8ed-overlay .qr8ed-vinyl-label {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 30px;
      height: 30px;
      border-radius: 50%;
      overflow: hidden;
      border: 1.5px solid #2a2a2e;
    }
    #qr8ed-overlay .qr8ed-vinyl-label img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    #qr8ed-overlay .qr8ed-spindle {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 4px;
      height: 4px;
      border-radius: 50%;
      background: #0c0a09;
      border: 1px solid #2a2a2e;
    }

    #qr8ed-overlay .qr8ed-track-info {
      flex: 1;
      min-width: 0;
    }

    #qr8ed-overlay .qr8ed-track-name {
      font-size: 14px;
      font-weight: 600;
      color: #fafaf9;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1.3;
    }

    #qr8ed-overlay .qr8ed-artist-name {
      font-size: 12px;
      color: #a8a29e;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-top: 2px;
    }

    #qr8ed-overlay .qr8ed-meta {
      display: flex;
      gap: 8px;
      margin-top: 6px;
    }

    #qr8ed-overlay .qr8ed-meta-pill {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      font-size: 10px;
      font-weight: 600;
      color: #d6d3d1;
      background: #1c1917;
      border: 1px solid #292524;
      border-radius: 6px;
      padding: 2px 6px;
      letter-spacing: 0.02em;
    }

    #qr8ed-overlay .qr8ed-tabs {
      display: flex;
      border-bottom: 1px solid #1c1917;
      flex-shrink: 0;
    }

    #qr8ed-overlay .qr8ed-tab {
      flex: 1;
      padding: 8px 0;
      text-align: center;
      font-size: 11px;
      font-weight: 600;
      color: #78716c;
      background: none;
      border: none;
      cursor: pointer;
      border-bottom: 2px solid transparent;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      transition: color 0.15s, border-color 0.15s;
    }
    #qr8ed-overlay .qr8ed-tab:hover { color: #d6d3d1; }
    #qr8ed-overlay .qr8ed-tab.active { color: #b8a67e; border-bottom-color: #b8a67e; }

    #qr8ed-overlay .qr8ed-panel {
      flex: 1;
      overflow-y: auto;
      min-height: 0;
      max-height: 400px;
      scrollbar-width: thin;
      scrollbar-color: rgba(255,255,255,0.1) transparent;
    }
    #qr8ed-overlay .qr8ed-panel::-webkit-scrollbar { width: 4px; }
    #qr8ed-overlay .qr8ed-panel::-webkit-scrollbar-track { background: transparent; }
    #qr8ed-overlay .qr8ed-panel::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 4px; }

    #qr8ed-overlay .qr8ed-lyrics {
      padding: 14px;
      font-size: 13px;
      line-height: 1.8;
      white-space: pre-wrap;
      color: #d4cfc0;
    }

    #qr8ed-overlay .qr8ed-lyric-line {
      transition: color 0.3s, font-weight 0.3s, opacity 0.3s;
      cursor: default;
    }
    #qr8ed-overlay .qr8ed-lyric-line.active {
      color: #ffffff;
      font-weight: 600;
      opacity: 1;
    }
    #qr8ed-overlay .qr8ed-lyric-line.past {
      color: #6b6355;
      opacity: 0.5;
    }
    #qr8ed-overlay .qr8ed-lyric-line.future {
      color: #d4cfc0;
      opacity: 0.7;
    }

    #qr8ed-overlay .qr8ed-annotated {
      border-bottom: 2px solid rgba(184,166,126,0.3);
      cursor: help;
      transition: border-color 0.15s, background 0.15s;
    }
    #qr8ed-overlay .qr8ed-annotated:hover {
      border-color: #b8a67e;
      background: rgba(184,166,126,0.15);
      border-radius: 2px;
    }
    #qr8ed-overlay .qr8ed-annotated.in-active {
      border-color: rgba(255,255,255,0.3);
    }
    #qr8ed-overlay .qr8ed-annotated.in-active:hover {
      border-color: #ffffff;
      background: rgba(255,255,255,0.1);
    }

    #qr8ed-overlay .qr8ed-annotation-popup {
      position: fixed;
      z-index: 2147483647;
      width: 280px;
      border-radius: 12px;
      padding: 12px 14px;
      font-size: 12px;
      line-height: 1.6;
      background: #1c1814;
      border: 1px solid #3a3425;
      color: #e8e0d0;
      box-shadow: 0 8px 32px rgba(0,0,0,0.8);
      pointer-events: none;
    }

    #qr8ed-overlay .qr8ed-annotation-label {
      display: block;
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #b8a67e;
      margin-bottom: 6px;
    }

    #qr8ed-overlay .qr8ed-annotation-votes {
      display: block;
      font-size: 10px;
      color: #8a7d6a;
      margin-top: 6px;
    }

    #qr8ed-overlay .qr8ed-playlist-panel {
      padding: 10px 14px;
    }

    #qr8ed-overlay .qr8ed-playlist-item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border-radius: 8px;
      cursor: pointer;
      border: none;
      background: none;
      color: #d6d3d1;
      font-size: 13px;
      width: 100%;
      text-align: left;
      transition: background 0.15s;
    }
    #qr8ed-overlay .qr8ed-playlist-item:hover { background: #1c1917; }

    #qr8ed-overlay .qr8ed-playlist-img {
      width: 36px;
      height: 36px;
      border-radius: 6px;
      object-fit: cover;
      background: #1c1917;
      flex-shrink: 0;
    }

    #qr8ed-overlay .qr8ed-playlist-name {
      flex: 1;
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-weight: 500;
    }

    #qr8ed-overlay .qr8ed-playlist-count {
      font-size: 11px;
      color: #78716c;
      flex-shrink: 0;
    }

    #qr8ed-overlay .qr8ed-added-badge {
      font-size: 10px;
      font-weight: 600;
      color: #22c55e;
      flex-shrink: 0;
    }

    #qr8ed-overlay .qr8ed-create-row {
      display: flex;
      gap: 8px;
      margin-top: 8px;
      padding-top: 8px;
      border-top: 1px solid #1c1917;
    }

    #qr8ed-overlay .qr8ed-create-input {
      flex: 1;
      background: #1c1917;
      border: 1px solid #292524;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 12px;
      color: #fafaf9;
      outline: none;
      font-family: inherit;
    }
    #qr8ed-overlay .qr8ed-create-input:focus { border-color: #b8a67e; }
    #qr8ed-overlay .qr8ed-create-input::placeholder { color: #57534e; }

    #qr8ed-overlay .qr8ed-create-btn {
      background: #b8a67e;
      border: none;
      border-radius: 8px;
      padding: 6px 12px;
      font-size: 11px;
      font-weight: 600;
      color: #0c0a09;
      cursor: pointer;
      white-space: nowrap;
    }
    #qr8ed-overlay .qr8ed-create-btn:hover { background: #c9b88f; }

    #qr8ed-overlay .qr8ed-empty {
      padding: 32px 14px;
      text-align: center;
      color: #57534e;
      font-size: 12px;
    }

    #qr8ed-overlay .qr8ed-loading {
      padding: 32px 14px;
      text-align: center;
      color: #78716c;
      font-size: 12px;
      animation: qr8ed-pulse 1.5s ease infinite;
    }

    #qr8ed-fab {
      position: fixed;
      bottom: 90px;
      right: 16px;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: linear-gradient(135deg, #b8a67e 0%, #8b7355 100%);
      border: none;
      cursor: pointer;
      z-index: 2147483647;
      box-shadow: 0 4px 16px rgba(0,0,0,0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.15s;
    }
    #qr8ed-fab:hover { transform: scale(1.08); }
    #qr8ed-fab svg { width: 20px; height: 20px; fill: #0c0a09; }
  `;
  document.head.appendChild(style);
}

function parseLrc(lrc) {
  const lines = [];
  for (const raw of lrc.split("\n")) {
    const match = raw.match(/^\[(\d{2}):(\d{2})\.(\d{2,3})\]\s*(.*)/);
    if (!match) continue;
    const mins = parseInt(match[1]);
    const secs = parseInt(match[2]);
    const ms = match[3].length === 2 ? parseInt(match[3]) * 10 : parseInt(match[3]);
    const time = mins * 60 + secs + ms / 1000;
    const text = match[4].trim();
    if (text) lines.push({ time, text });
  }
  return lines;
}

function renderAnnotatedText(text, annotations, isActive) {
  if (!annotations || !annotations.length) return escapeHtml(text);

  const matches = [];
  annotations.forEach((ann, i) => {
    if (!ann.referentText) return;
    const idx = text.toLowerCase().indexOf(ann.referentText.toLowerCase());
    if (idx !== -1) matches.push({ start: idx, end: idx + ann.referentText.length, index: i });
  });
  matches.sort((a, b) => a.start - b.start);

  const cleaned = [];
  for (const m of matches) {
    if (cleaned.length === 0 || m.start >= cleaned[cleaned.length - 1].end) cleaned.push(m);
  }
  if (cleaned.length === 0) return escapeHtml(text);

  let html = "";
  let cursor = 0;
  for (const m of cleaned) {
    if (m.start > cursor) html += escapeHtml(text.slice(cursor, m.start));
    const ann = annotations[m.index];
    const activeClass = isActive ? " in-active" : "";
    const annJson = escapeHtml(JSON.stringify({ body: ann.body, votes: ann.votes }));
    html += `<span class="qr8ed-annotated${activeClass}" data-qr8ed-ann='${annJson}'>${escapeHtml(text.slice(m.start, m.end))}</span>`;
    cursor = m.end;
  }
  if (cursor < text.length) html += escapeHtml(text.slice(cursor));
  return html;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function getMusicalKeyName(key, mode) {
  if (key == null || key < 0) return null;
  const keys = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
  const modeName = mode === 1 ? "Major" : mode === 0 ? "Minor" : "";
  return `${keys[key]}${modeName ? " " + modeName : ""}`;
}

function buildOverlay() {
  if (!currentTrackData) return;

  if (overlayEl) overlayEl.remove();
  const popup = document.getElementById("qr8ed-annotation-popup");
  if (popup) popup.remove();

  overlayEl = document.createElement("div");
  overlayEl.id = "qr8ed-overlay";

  const track = currentTrackData;
  const image = track.image || track.album?.image || "";
  const keyName = getMusicalKeyName(track.musicalKey, track.musicalMode);
  const bpm = track.bpm ? Math.round(track.bpm) : null;

  let html = `
    <div class="qr8ed-header">
      <span class="qr8ed-logo">qr8ed</span>
      <button class="qr8ed-close" id="qr8ed-close">&times;</button>
    </div>
    <div class="qr8ed-hero">
      <div class="qr8ed-vinyl-wrap">
        <div class="qr8ed-vinyl ${isPlaying ? "spinning" : ""}" id="qr8ed-vinyl">
          <div class="qr8ed-vinyl-label">${image ? `<img src="${escapeHtml(image)}" alt="">` : ""}</div>
          <div class="qr8ed-spindle"></div>
        </div>
      </div>
      <div class="qr8ed-track-info">
        <div class="qr8ed-track-name">${escapeHtml(track.name || "")}</div>
        <div class="qr8ed-artist-name">${escapeHtml(track.artist?.name || "")}</div>
        <div class="qr8ed-meta">
          ${bpm ? `<span class="qr8ed-meta-pill">${bpm} BPM</span>` : ""}
          ${keyName ? `<span class="qr8ed-meta-pill">${escapeHtml(keyName)}</span>` : ""}
        </div>
      </div>
    </div>
    <div class="qr8ed-tabs">
      <button class="qr8ed-tab ${lyricsTab === "lyrics" ? "active" : ""}" data-tab="lyrics">Lyrics</button>
      <button class="qr8ed-tab ${lyricsTab === "playlist" ? "active" : ""}" data-tab="playlist">Add to Playlist</button>
    </div>
    <div class="qr8ed-panel" id="qr8ed-panel">
      ${renderPanel()}
    </div>
  `;

  overlayEl.innerHTML = html;
  document.body.appendChild(overlayEl);

  overlayEl.querySelector("#qr8ed-close").addEventListener("click", () => {
    panelOpen = false;
    overlayEl.remove();
    overlayEl = null;
    showFab();
  });

  overlayEl.querySelectorAll(".qr8ed-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      lyricsTab = tab.dataset.tab;
      updateTabs();
      updatePanel();
    });
  });

  setupAnnotationHovers();
  setupPlaylistActions();
  startLyricsSync();
}

function renderPanel() {
  if (lyricsTab === "lyrics") return renderLyricsPanel();
  if (lyricsTab === "playlist") return renderPlaylistPanel();
  return "";
}

function renderLyricsPanel() {
  if (!lyricsData && !currentTrackData) return `<div class="qr8ed-loading">Loading lyrics...</div>`;
  if (lyricsData === "loading") return `<div class="qr8ed-loading">Loading lyrics...</div>`;
  if (!lyricsData || (!lyricsData.syncedLyrics && !lyricsData.lyrics)) {
    return `<div class="qr8ed-empty">No lyrics available</div>`;
  }

  const annotations = annotationsData || [];

  if (lyricsData.syncedLyrics) {
    const lines = parseLrc(lyricsData.syncedLyrics);
    if (lines.length > 0) {
      const currentIndex = lines.reduce((acc, line, i) => (line.time <= playbackPosition + 0.5 ? i : acc), -1);
      return `<div class="qr8ed-lyrics" id="qr8ed-lyrics-container">` +
        lines.map((line, i) => {
          const cls = i === currentIndex ? "active" : i < currentIndex ? "past" : "future";
          const content = renderAnnotatedText(line.text, annotations, i === currentIndex);
          return `<span class="qr8ed-lyric-line ${cls}" data-line="${i}" data-time="${line.time}">${content}</span>`;
        }).join("\n") +
        `</div>`;
    }
  }

  if (lyricsData.lyrics) {
    return `<div class="qr8ed-lyrics">${renderAnnotatedText(lyricsData.lyrics, annotations, false)}</div>`;
  }

  return `<div class="qr8ed-empty">No lyrics available</div>`;
}

function renderPlaylistPanel() {
  if (!playlistsData) return `<div class="qr8ed-loading">Loading playlists...</div>`;
  if (playlistsData === "loading") return `<div class="qr8ed-loading">Loading playlists...</div>`;

  const customPlaylists = (playlistsData.playlists || []).filter((p) => p.source === "custom");

  let html = `<div class="qr8ed-playlist-panel">`;
  if (customPlaylists.length === 0) {
    html += `<div class="qr8ed-empty" style="padding:16px 0">No custom playlists yet</div>`;
  } else {
    for (const p of customPlaylists) {
      html += `
        <button class="qr8ed-playlist-item" data-playlist-id="${escapeHtml(p.id)}">
          ${p.image ? `<img class="qr8ed-playlist-img" src="${escapeHtml(p.image)}" alt="">` : `<div class="qr8ed-playlist-img" style="display:flex;align-items:center;justify-content:center;font-size:16px">♫</div>`}
          <span class="qr8ed-playlist-name">${escapeHtml(p.name)}</span>
          <span class="qr8ed-playlist-count">${p.tracks || 0} ${(p.tracks || 0) === 1 ? 'track' : 'tracks'}</span>
        </button>
      `;
    }
  }

  html += `
    <div class="qr8ed-create-row">
      <input class="qr8ed-create-input" id="qr8ed-new-playlist" placeholder="New playlist name..." />
      <button class="qr8ed-create-btn" id="qr8ed-create-playlist">Create & Add</button>
    </div>
  </div>`;

  return html;
}

function updatePanel() {
  const panel = overlayEl?.querySelector("#qr8ed-panel");
  if (!panel) return;
  panel.innerHTML = renderPanel();
  setupAnnotationHovers();
  setupPlaylistActions();
}

function updateTabs() {
  if (!overlayEl) return;
  overlayEl.querySelectorAll(".qr8ed-tab").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.tab === lyricsTab);
  });
}

function setupAnnotationHovers() {
  if (!overlayEl) return;
  overlayEl.querySelectorAll(".qr8ed-annotated").forEach((el) => {
    el.addEventListener("mouseenter", (e) => {
      let popup = document.getElementById("qr8ed-annotation-popup");
      if (popup) popup.remove();

      try {
        const ann = JSON.parse(el.dataset.qr8edAnn);
        popup = document.createElement("div");
        popup.id = "qr8ed-annotation-popup";
        popup.className = "qr8ed-annotation-popup";

        const rect = el.getBoundingClientRect();
        let top = rect.bottom + 6;
        if (top + 150 > window.innerHeight) top = rect.top - 156;
        const left = Math.max(8, Math.min(rect.left, window.innerWidth - 288));

        popup.style.cssText = `position:fixed;z-index:2147483647;width:280px;border-radius:12px;padding:12px 14px;font-size:12px;line-height:1.6;background:#1c1814;border:1px solid #3a3425;color:#e8e0d0;box-shadow:0 8px 32px rgba(0,0,0,0.8);pointer-events:none;top:${top}px;left:${left}px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;`;

        const body = ann.body.length > 400 ? ann.body.slice(0, 400) + "…" : ann.body;
        popup.innerHTML = `
          <span style="display:block;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;color:#b8a67e;margin-bottom:6px">Annotation</span>
          ${escapeHtml(body)}
          ${ann.votes > 0 ? `<span style="display:block;font-size:10px;color:#8a7d6a;margin-top:6px">${ann.votes} upvote${ann.votes !== 1 ? "s" : ""}</span>` : ""}
        `;
        document.body.appendChild(popup);
      } catch {}
    });

    el.addEventListener("mouseleave", () => {
      const popup = document.getElementById("qr8ed-annotation-popup");
      if (popup) popup.remove();
    });
  });
}

function setupPlaylistActions() {
  if (!overlayEl) return;

  overlayEl.querySelectorAll(".qr8ed-playlist-item").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const playlistId = btn.dataset.playlistId;
      if (!playlistId || !currentTrackData) return;
      btn.disabled = true;

      const result = await apiPost(`/api/playlists/${playlistId}/tracks`, {
        tracks: [{
          trackName: currentTrackData.name,
          artist: currentTrackData.artist?.name || "",
          album: currentTrackData.album?.name || "",
          image: currentTrackData.image || currentTrackData.album?.image || "",
          spotifyId: currentTrackData.spotifyId || "",
        }],
      });
      if (result !== null) {
        const badge = btn.querySelector(".qr8ed-playlist-count");
        if (badge) badge.outerHTML = `<span class="qr8ed-added-badge">✓ Added</span>`;
      }
      btn.disabled = false;
    });
  });

  const createBtn = overlayEl.querySelector("#qr8ed-create-playlist");
  const nameInput = overlayEl.querySelector("#qr8ed-new-playlist");
  if (createBtn && nameInput) {
    createBtn.addEventListener("click", async () => {
      const name = nameInput.value.trim();
      if (!name || !currentTrackData) return;
      createBtn.disabled = true;
      createBtn.textContent = "Creating...";

      const playlist = await createPlaylistAndAdd(name);
      if (playlist) {
        nameInput.value = "";
        await loadPlaylists();
        updatePanel();
      }
      createBtn.disabled = false;
      createBtn.textContent = "Create & Add";
    });
  }
}

async function createPlaylistAndAdd(name) {
  const created = await apiPost("/api/library", { name });
  if (!created?.id) return null;

  const added = await apiPost(`/api/playlists/${created.id}/tracks`, {
    tracks: [{
      trackName: currentTrackData.name,
      artist: currentTrackData.artist?.name || "",
      album: currentTrackData.album?.name || "",
      image: currentTrackData.image || currentTrackData.album?.image || "",
      spotifyId: currentTrackData.spotifyId || "",
    }],
  });

  return added ? created : null;
}

function startLyricsSync() {
  if (lyricsInterval) clearInterval(lyricsInterval);
  lyricsInterval = setInterval(() => {
    if (!overlayEl || lyricsTab !== "lyrics" || !lyricsData?.syncedLyrics) return;
    if (!isPlaying) return;

    const elapsed = (Date.now() - lastPositionUpdate) / 1000;
    const currentPos = playbackPosition + elapsed;
    const lines = parseLrc(lyricsData.syncedLyrics);
    const currentIndex = lines.reduce((acc, line, i) => (line.time <= currentPos + 0.5 ? i : acc), -1);

    const container = overlayEl.querySelector("#qr8ed-lyrics-container");
    if (!container) return;

    container.querySelectorAll(".qr8ed-lyric-line").forEach((el) => {
      const lineIdx = parseInt(el.dataset.line);
      el.className = "qr8ed-lyric-line " + (lineIdx === currentIndex ? "active" : lineIdx < currentIndex ? "past" : "future");
    });

    const activeLine = container.querySelector(".qr8ed-lyric-line.active");
    if (activeLine) {
      const panel = overlayEl.querySelector("#qr8ed-panel");
      if (panel) {
        const lineTop = activeLine.offsetTop - container.offsetTop;
        const target = lineTop - panel.clientHeight / 2;
        panel.scrollTo({ top: target, behavior: "smooth" });
      }
    }
  }, 200);
}

function showFab() {
  let fab = document.getElementById("qr8ed-fab");
  if (fab) fab.remove();
  if (panelOpen) return;

  fab = document.createElement("button");
  fab.id = "qr8ed-fab";
  fab.innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55C7.79 13 6 14.79 6 17s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg>`;
  fab.addEventListener("click", () => {
    panelOpen = true;
    fab.remove();
    buildOverlay();
  });
  document.body.appendChild(fab);
}

async function loadTrackData(track, artist) {
  const slug = slugify(track, artist);
  if (slug === currentSlug && currentTrackData) return;
  currentSlug = slug;
  currentTrackData = null;
  lyricsData = "loading";
  annotationsData = null;

  if (overlayEl) buildOverlay();

  const trackData = await apiFetch(`/api/music/track/${slug}?track=${encodeURIComponent(track)}&artist=${encodeURIComponent(artist)}`);
  if (trackData && !trackData.error) {
    currentTrackData = trackData;
  } else {
    currentTrackData = { name: track, artist: { name: artist }, image: null };
  }

  if (panelOpen) buildOverlay();

  const [lyrics, playlists] = await Promise.all([
    apiFetch(`/api/music/lyrics/${slug}`),
    loadPlaylists(),
  ]);

  lyricsData = lyrics || { lyrics: null, syncedLyrics: null };

  if (lyrics?.geniusId) {
    const genius = await apiFetch(`/api/music/genius/${lyrics.geniusId}`);
    if (genius?.annotations) annotationsData = genius.annotations;
  }

  if (panelOpen) buildOverlay();
}

async function loadPlaylists() {
  if (playlistsData && playlistsData !== "loading") return;
  playlistsData = "loading";
  const data = await apiFetch("/api/library");
  playlistsData = data || { playlists: [] };
}

function handleNowPlaying(data) {
  isPlaying = true;
  const vinyl = overlayEl?.querySelector("#qr8ed-vinyl");
  if (vinyl) vinyl.classList.add("spinning");

  loadTrackData(data.track, data.artist);
}

function handlePlaybackStopped() {
  isPlaying = false;
  const vinyl = overlayEl?.querySelector("#qr8ed-vinyl");
  if (vinyl) vinyl.classList.remove("spinning");
}

function handlePositionUpdate(data) {
  playbackPosition = data.position || 0;
  isPlaying = data.isPlaying !== false;
  lastPositionUpdate = Date.now();

  const vinyl = overlayEl?.querySelector("#qr8ed-vinyl");
  if (vinyl) {
    if (isPlaying) vinyl.classList.add("spinning");
    else vinyl.classList.remove("spinning");
  }
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "NOW_PLAYING" && msg.data) handleNowPlaying(msg.data);
  if (msg.type === "PLAYBACK_STOPPED") handlePlaybackStopped();
  if (msg.type === "POSITION_UPDATE") handlePositionUpdate(msg.data);
});

injectStyles();
showFab();
