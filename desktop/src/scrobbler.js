const { execFile } = require("child_process");
const https = require("https");
const http = require("http");
const path = require("path");
const os = require("os");

const POLL_INTERVAL = 5000;
const MEDIA_SCRIPT = path.join(__dirname, "media-detect.ps1");
const MEDIA_CONTROL_SCRIPT = path.join(__dirname, "media-control.ps1");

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
    this._timer = null;
    this.deviceName = os.hostname();
  }

  setToken(token, cookieName) {
    this.token = token;
    if (cookieName) this.cookieName = cookieName;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this._poll();
  }

  stop() {
    this.running = false;
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
  }

  _poll() {
    if (!this.running) return;

    if (this.enabled && this.token) {
      this._getNowPlaying()
        .then((sessions) => {
          if (sessions && sessions.length > 0) {
            this.currentSessions = sessions.map((s) => ({
              track: s.track,
              artist: s.artist,
              album: s.album,
              app: friendlyAppName(s.appId),
            }));

            for (const s of sessions) {
              const key = `${s.track}|${s.artist}`;
              const app = friendlyAppName(s.appId);
              if (!this.lastTrackKeys.has(app) || this.lastTrackKeys.get(app) !== key) {
                this.lastTrackKeys.set(app, key);
                this._sendScrobble(s);
              }
            }

            const primary = sessions[0];
            const display = `${primary.track} — ${primary.artist}`;
            if (this.currentDisplay !== display) {
              this.currentDisplay = display;
              if (this.onTrackChange) this.onTrackChange(display);
            }
          } else {
            if (this.currentSessions.length > 0 || this.currentDisplay !== "Nothing playing") {
              this.currentSessions = [];
              this.lastTrackKeys.clear();
              this.currentDisplay = "Nothing playing";
              if (this.onTrackChange) this.onTrackChange("Nothing playing");
            }
          }
        })
        .catch(() => {})
        .finally(() => {
          this._pollCommands();
          this._timer = setTimeout(() => this._poll(), POLL_INTERVAL);
        });
    } else {
      this._timer = setTimeout(() => this._poll(), POLL_INTERVAL);
    }
  }

  _getNowPlaying() {
    return new Promise((resolve) => {
      if (process.platform !== "win32") {
        resolve([]);
        return;
      }

      execFile(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", MEDIA_SCRIPT],
        { timeout: 8000, windowsHide: true },
        (err, stdout) => {
          if (err) {
            resolve([]);
            return;
          }
          try {
            const data = JSON.parse(stdout.trim());
            const arr = Array.isArray(data) ? data : data.track ? [data] : [];
            resolve(arr.filter((s) => s.track));
          } catch {
            resolve([]);
          }
        }
      );
    });
  }

  _sendScrobble(info) {
    if (!this.token || !this.serverUrl) return;

    const app = friendlyAppName(info.appId);
    const payload = JSON.stringify({
      track: info.track,
      artist: info.artist,
      album: info.album || undefined,
      source: "device-connector",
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
}

  executeMediaControl(action) {
    return new Promise((resolve) => {
      if (process.platform !== "win32") {
        resolve({ ok: false, error: "unsupported_platform" });
        return;
      }
      execFile(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", MEDIA_CONTROL_SCRIPT, "-Action", action],
        { timeout: 5000, windowsHide: true },
        (err, stdout) => {
          if (err) {
            resolve({ ok: false, error: "exec_failed" });
            return;
          }
          try {
            resolve(JSON.parse(stdout.trim()));
          } catch {
            resolve({ ok: false, error: "parse_failed" });
          }
        }
      );
    });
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
              this.executeMediaControl(parsed.command);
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
