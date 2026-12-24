const https = require("https");
const http = require("http");
const os = require("os");
const path = require("path");
const { exec } = require("child_process");
const { promisify } = require("util");
const execAsync = promisify(exec);
let smtc;
try {
  smtc = require("@eisland/windows-smtc-helper");
} catch {
  smtc = null;
}

const POLL_INTERVAL = 5000;
const COMMAND_POLL_INTERVAL = 5000; // Slower fallback — SSE is primary

const APP_NAMES = {
  "spotify.exe": "Spotify",
  "spotify": "Spotify",
  "chrome.exe": "Chrome",
  "msedge.exe": "Edge",
  "firefox.exe": "Firefox",
  "vlc.exe": "VLC",
  "wmplayer.exe": "Windows Media Player",
  "music.ui.exe": "Windows Media Player",
  "foobar2000.exe": "foobar2000",
  "itunes.exe": "iTunes",
  "brave.exe": "Brave",
  "opera.exe": "Opera",
};

const ALLOWED_SOURCES = new Set([
  "Spotify",
  "Chrome", "Edge", "Firefox", "Brave", "Opera",
]);

const BLOCKED_TITLES = new Set([
  "qr8ed", "qr8ed.", "new tab", "google", "youtube",
  "settings", "extensions", "downloads", "history",
  "home", "watch later", "liked videos", "subscriptions",
]);

const NON_MUSIC_PATTERNS = [
  /\bprank\b/i, /\bvlog\b/i, /\btutorial\b/i, /\breview\b/i,
  /\bunboxing\b/i, /\breaction\b/i, /\bgameplay\b/i, /\bwalkthrough\b/i,
  /\blet'?s\s+play\b/i, /\bpodcast\b/i, /\binterview\b/i, /\bcooking\b/i,
  /\bhow\s+to\b/i, /\bdiy\b/i, /\basmr\b/i, /\bcompilation\b/i,
  /\bfails?\b/i, /\bfunny\b/i, /\bmeme\b/i, /\bchallenge\b/i,
  /\bstorytime\b/i, /\bhaul\b/i, /\bmukbang\b/i, /\bgrwm\b/i,
  /\bfortnite\b/i, /\bminecraft\b/i, /\broblox\b/i, /\bgta\b/i,
  /\b#fyp\b/i, /\b#\w*prank/i, /\b#\w*funny/i, /\btiktok\b/i,
  /\bshorts?\b/i, /\bsubscribe\b/i, /\bstream\b/i, /\btwitch\b/i,
  /\bep\.?\s*\d+\b/i, /\bepisode\s+\d+\b/i,
];

function friendlyAppName(appId) {
  if (!appId) return "Unknown";
  const lower = appId.toLowerCase();
  for (const [key, name] of Object.entries(APP_NAMES)) {
    if (lower.includes(key)) return name;
  }
  const parts = appId.replace(/\.exe$/i, "").split(/[\\/.]/);
  return parts[parts.length - 1] || "Unknown";
}

class Scrobbler {
  constructor(serverUrl, token, cookieName) {
    this.serverUrl = serverUrl;
    this.token = token;
    this.cookieName = cookieName || "__Secure-next-auth.session-token";
    this.enabled = true;
    this.running = false;
    this.lastTrackKeys = new Map();
    this.currentSessions = [];
    this.currentDisplay = "Nothing playing";
    this.onTrackChange = null;
    this.onStatusUpdate = null;
    this._timer = null;
    this._commandTimer = null;
    this._monitor = null;
    this._sseRequest = null;
    this._sseReconnectTimer = null;
    this._sseReconnectDelay = 1000;
    this._lastPushTime = 0;
    this._pushTimer = null;
    this._lastPushedAllowed = false;
    this.deviceName = os.hostname();
  }

  setToken(token, cookieName) {
    this.token = token;
    if (cookieName) this.cookieName = cookieName;
  }

  start() {
    if (this.running) return;
    this.running = true;

    if (smtc) {
      this._startMonitor();
    }

    this._poll();
    this._connectSSE();
    this._pollCommandsLoop();
  }

  stop() {
    this.running = false;
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
    if (this._commandTimer) {
      clearTimeout(this._commandTimer);
      this._commandTimer = null;
    }
    if (this._monitor) {
      this._monitor.stop();
      this._monitor = null;
    }
    if (this._sseRequest) {
      this._sseRequest.destroy();
      this._sseRequest = null;
    }
    if (this._pushTimer) {
      clearTimeout(this._pushTimer);
      this._pushTimer = null;
    }
    if (this._sseReconnectTimer) {
      clearTimeout(this._sseReconnectTimer);
      this._sseReconnectTimer = null;
    }
  }

  _startMonitor() {
    if (!smtc) return;
    try {
      this._monitor = new smtc.SmtcMonitor();

      this._monitor.on("session-media-changed", (_appId, _media) => {
        this._updateFromSmtc();
      });

      this._monitor.on("session-playback-changed", (_appId, _playback) => {
        this._updateFromSmtc();
      });

      this._monitor.on("session-timeline-changed", (_appId, _timeline) => {
        const status = this.getFullStatus();
        if (this.onStatusUpdate) {
          this.onStatusUpdate(status);
        }
        if (status && ALLOWED_SOURCES.has(status.app)) {
          this._pushMediaStateThrottled();
        }
      });

      this._monitor.on("session-removed", () => {
        this._updateFromSmtc();
      });

      this._monitor.on("error", () => {});

      this._monitor.start();
    } catch {
      this._monitor = null;
    }
  }

  _updateFromSmtc() {
    if (!smtc) return;

    try {
      const status = smtc.getStatus();
      if (!status || !status.isAvailable || !status.title) {
        if (this.currentSessions.length > 0 || this.currentDisplay !== "Nothing playing") {
          this.currentSessions = [];
          this.lastTrackKeys.clear();
          this.currentDisplay = "Nothing playing";
          if (this.onTrackChange) this.onTrackChange("Nothing playing");
          if (this.onStatusUpdate) this.onStatusUpdate(this.getFullStatus());
        }
        return;
      }

      const app = friendlyAppName(status.sourceAppUserModelId);

      const isBrowser = app !== "Spotify" && ALLOWED_SOURCES.has(app);
      const titleLower = (status.title || "").toLowerCase().trim();
      const blocked = !ALLOWED_SOURCES.has(app)
        || (isBrowser && BLOCKED_TITLES.has(titleLower))
        || (isBrowser && !status.artist)
        || (isBrowser && NON_MUSIC_PATTERNS.some((p) => p.test(status.title)))
        || (isBrowser && (status.title.match(/#\w+/g) || []).length >= 2)
        || (isBrowser && status.title.length > 120);

      if (blocked) {
        if (this.currentSessions.length > 0 || this.currentDisplay !== "Nothing playing") {
          this.currentSessions = [];
          this.lastTrackKeys.clear();
          this.currentDisplay = "Nothing playing";
          if (this.onTrackChange) this.onTrackChange("Nothing playing");
          if (this.onStatusUpdate) this.onStatusUpdate(this.getFullStatus());
        }
        if (this._lastPushedAllowed) {
          this._lastPushedAllowed = false;
          this._pushClearedState();
        }
        return;
      }

      const session = {
        track: status.title,
        artist: status.artist || "Unknown",
        album: status.albumTitle || null,
        app,
      };

      this.currentSessions = [session];

      const key = `${status.title}|${status.artist}`;
      if (!this.lastTrackKeys.has(app) || this.lastTrackKeys.get(app) !== key) {
        this.lastTrackKeys.set(app, key);
        if (this.enabled && this.token) {
          this._sendScrobble({
            track: status.title,
            artist: status.artist,
            album: status.albumTitle,
            appId: status.sourceAppUserModelId,
          });
        }
      }

      const display = `${status.title} — ${status.artist}`;
      if (this.currentDisplay !== display) {
        this.currentDisplay = display;
        if (this.onTrackChange) this.onTrackChange(display);
      }

      if (this.onStatusUpdate) {
        this.onStatusUpdate(this.getFullStatus());
      }

      this._lastPushedAllowed = true;
      this._pushMediaState();
      this._lastPushTime = Date.now();
    } catch {}
  }

  getFullStatus() {
    if (!smtc) return null;
    try {
      const status = smtc.getStatus();
      if (!status || !status.isAvailable) return null;
      const app = friendlyAppName(status.sourceAppUserModelId);
      if (!ALLOWED_SOURCES.has(app)) return null;
      const isBrowser = app !== "Spotify" && ALLOWED_SOURCES.has(app);
      const statusTitle = status.title || "";
      if (isBrowser && (!status.artist || BLOCKED_TITLES.has(statusTitle.toLowerCase().trim()) || NON_MUSIC_PATTERNS.some((p) => p.test(statusTitle)) || (statusTitle.match(/#\w+/g) || []).length >= 2 || statusTitle.length > 120)) return null;
      return {
        title: status.title,
        artist: status.artist,
        album: status.albumTitle,
        albumArtist: status.albumArtist,
        thumbnail: status.thumbnail,
        playbackStatus: status.playbackStatus,
        shuffle: status.isShuffleActive,
        repeatMode: status.repeatMode,
        timeline: status.timeline,
        controls: status.controls,
        app: friendlyAppName(status.sourceAppUserModelId),
      };
    } catch {
      return null;
    }
  }

  getTimestamp() {
    if (!smtc) return null;
    try {
      return smtc.getTimestamp();
    } catch {
      return null;
    }
  }

  async setVolume(level) {
    if (process.platform !== "win32") return { success: false, error: "not_windows" };
    const scriptPath = path.join(__dirname, "volume-control.ps1");
    try {
      await execAsync(
        `powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "${scriptPath}" set ${Number(level)}`,
        { timeout: 5000 }
      );
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  async getVolume() {
    if (process.platform !== "win32") return null;
    const scriptPath = path.join(__dirname, "volume-control.ps1");
    try {
      const { stdout } = await execAsync(
        `powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "${scriptPath}" get`,
        { timeout: 5000 }
      );
      const result = JSON.parse(stdout.trim());
      return result.volume;
    } catch {
      return null;
    }
  }

  async getAudioDevice() {
    if (process.platform !== "win32") return null;
    const scriptPath = path.join(__dirname, "volume-control.ps1");
    try {
      const { stdout } = await execAsync(
        `powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "${scriptPath}" device`,
        { timeout: 5000 }
      );
      const result = JSON.parse(stdout.trim());
      return result.name || null;
    } catch {
      return null;
    }
  }

  executeMediaControl(action) {
    if (!smtc) return { success: false, error: "smtc_not_available" };

    try {
      switch (action) {
        case "play":
          return smtc.play();
        case "pause":
          return smtc.pause();
        case "playpause": {
          const status = smtc.getStatus();
          if (status && status.playbackStatus === "playing") {
            return smtc.pause();
          }
          return smtc.play();
        }
        case "next":
          return smtc.next();
        case "prev":
        case "previous":
          return smtc.previous();
        case "stop":
          return smtc.stop();
        default:
          if (typeof action === "string" && action.startsWith("seek:")) {
            const pos = parseFloat(action.split(":")[1]);
            if (!isNaN(pos)) return smtc.seek(pos);
          }
          return { success: false, error: "unknown_action" };
      }
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  _connectSSE() {
    if (!this.running || !this.token || !this.serverUrl) return;

    const url = new URL(`${this.serverUrl}/api/media-stream?channel=commands`);
    const mod = url.protocol === "https:" ? https : http;

    const req = mod.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: `${url.pathname}${url.search}`,
        method: "GET",
        headers: {
          Cookie: `${this.cookieName}=${this.token}`,
          Accept: "text/event-stream",
          "Cache-Control": "no-cache",
        },
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          this._scheduleSSEReconnect();
          return;
        }

        let buffer = "";
        res.on("data", (chunk) => {
          buffer += chunk.toString();
          const parts = buffer.split("\n\n");
          buffer = parts.pop() || "";
          for (const part of parts) {
            if (part.startsWith(":")) continue;
            const eventMatch = part.match(/^event:\s*(.+)$/m);
            const dataMatch = part.match(/^data:\s*(.+)$/m);
            if (eventMatch?.[1] === "media-command" && dataMatch) {
              try {
                const cmd = JSON.parse(dataMatch[1]);
                if (cmd.action === "volume" && cmd.value != null) {
                  this.setVolume(cmd.value);
                } else if (cmd.action === "seek" && cmd.value != null) {
                  this.executeMediaControl(`seek:${cmd.value}`);
                } else {
                  this.executeMediaControl(cmd.action);
                }
              } catch {}
            }
          }
        });

        res.on("end", () => {
          this._scheduleSSEReconnect();
        });

        res.on("error", () => {
          this._scheduleSSEReconnect();
        });

        // Connection succeeded — reset backoff
        this._sseReconnectDelay = 1000;
      }
    );

    req.on("error", () => {
      this._scheduleSSEReconnect();
    });

    req.end();
    this._sseRequest = req;
  }

  _scheduleSSEReconnect() {
    if (!this.running) return;
    this._sseRequest = null;
    const delay = this._sseReconnectDelay;
    this._sseReconnectDelay = Math.min(delay * 2, 30000);
    this._sseReconnectTimer = setTimeout(() => this._connectSSE(), delay);
  }

  _poll() {
    if (!this.running) return;

    if (this.enabled && this.token) {
      if (smtc) {
        this._updateFromSmtc();
      }
    }

    this._timer = setTimeout(() => this._poll(), POLL_INTERVAL);
  }

  _pollCommandsLoop() {
    if (!this.running) return;
    if (this.token) {
      this._pollCommands();
    }
    this._commandTimer = setTimeout(() => this._pollCommandsLoop(), COMMAND_POLL_INTERVAL);
  }

  _pushClearedState() {
    if (!this.token || !this.serverUrl) return;
    const payload = JSON.stringify({
      track: null, artist: null, album: null, image: null,
      playbackStatus: "stopped", position: 0, duration: 0,
      volume: null, controls: null, app: null, audioDevice: null,
    });
    const url = new URL(`${this.serverUrl}/api/media-status`);
    const mod = url.protocol === "https:" ? https : http;
    const req = mod.request({
      hostname: url.hostname, port: url.port, path: url.pathname,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `${this.cookieName}=${this.token}`,
        "Content-Length": Buffer.byteLength(payload),
      },
    }, (res) => { res.resume(); });
    req.on("error", () => {});
    req.write(payload);
    req.end();
  }

  async _pushMediaState() {
    if (!this.token || !this.serverUrl) return;

    const status = this.getFullStatus();
    if (!status) return;

    const [vol, audioDeviceName] = await Promise.all([
      this.getVolume(),
      this.getAudioDevice(),
    ]);

    const payload = JSON.stringify({
      track: status.title || null,
      artist: status.artist || null,
      album: status.album || null,
      image: status.thumbnail || null,
      playbackStatus: status.playbackStatus || "unknown",
      position: status.timeline?.position ?? 0,
      duration: status.timeline?.endTime ?? 0,
      volume: vol != null ? Math.round(vol) : null,
      controls: status.controls || null,
      app: status.app || null,
      audioDevice: audioDeviceName,
    });

    const url = new URL(`${this.serverUrl}/api/media-status`);
    const mod = url.protocol === "https:" ? https : http;

    const req = mod.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `${this.cookieName}=${this.token}`,
          "Content-Length": Buffer.byteLength(payload),
        },
      },
      (res) => { res.resume(); }
    );
    req.on("error", () => {});
    req.write(payload);
    req.end();
  }

  _pushMediaStateThrottled() {
    const now = Date.now();
    const elapsed = now - this._lastPushTime;
    if (elapsed >= 3000) {
      this._lastPushTime = now;
      this._pushMediaState();
    } else if (!this._pushTimer) {
      this._pushTimer = setTimeout(() => {
        this._pushTimer = null;
        this._lastPushTime = Date.now();
        this._pushMediaState();
      }, 3000 - elapsed);
    }
  }

  _sendScrobble(info) {
    if (!this.token || !this.serverUrl) return;

    const app = friendlyAppName(info.appId);
    const payload = JSON.stringify({
      track: info.track,
      artist: info.artist,
      album: info.album || undefined,
      source: "windows-scrobble",
      clientId: "windows",
      device: this.deviceName,
      app,
    });

    const url = new URL(`${this.serverUrl}/api/scrobble`);
    const mod = url.protocol === "https:" ? https : http;

    const req = mod.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `${this.cookieName}=${this.token}`,
          "Content-Length": Buffer.byteLength(payload),
        },
      },
      (res) => {
        res.resume();
      }
    );

    req.on("error", () => {});
    req.write(payload);
    req.end();
  }

  _pollCommands() {
    if (!this.token || !this.serverUrl) return;

    const url = new URL(`${this.serverUrl}/api/media-control`);
    const mod = url.protocol === "https:" ? https : http;

    const req = mod.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname,
        method: "GET",
        headers: {
          Cookie: `${this.cookieName}=${this.token}`,
        },
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            const parsed = JSON.parse(data);
            if (parsed.command) {
              if (parsed.command === "volume" && parsed.value != null) {
                this.setVolume(parsed.value);
              } else {
                this.executeMediaControl(parsed.command);
              }
            }
          } catch {}
        });
      }
    );
    req.on("error", () => {});
    req.end();
  }
}

module.exports = { Scrobbler };
