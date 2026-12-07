const { execFile } = require("child_process");
const https = require("https");
const http = require("http");
const path = require("path");

const POLL_INTERVAL = 5000;
const MEDIA_SCRIPT = path.join(__dirname, "media-detect.ps1");

class Scrobbler {
  constructor(serverUrl, token, cookieName) {
    this.serverUrl = serverUrl;
    this.token = token;
    this.cookieName = cookieName || "__Secure-next-auth.session-token";
    this.enabled = true;
    this.running = false;
    this.lastTrackKey = null;
    this.currentDisplay = "Nothing playing";
    this.onTrackChange = null;
    this._timer = null;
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
        .then((info) => {
          if (info && info.track) {
            const key = `${info.track}|${info.artist}`;
            const display = `${info.track} — ${info.artist}`;

            if (key !== this.lastTrackKey) {
              this.lastTrackKey = key;
              this.currentDisplay = display;
              if (this.onTrackChange) this.onTrackChange(display);
              this._sendScrobble(info);
            } else if (this.currentDisplay !== display) {
              this.currentDisplay = display;
              if (this.onTrackChange) this.onTrackChange(display);
            }
          } else {
            if (this.currentDisplay !== "Nothing playing") {
              this.currentDisplay = "Nothing playing";
              this.lastTrackKey = null;
              if (this.onTrackChange) this.onTrackChange("Nothing playing");
            }
          }
        })
        .catch(() => {})
        .finally(() => {
          this._timer = setTimeout(() => this._poll(), POLL_INTERVAL);
        });
    } else {
      this._timer = setTimeout(() => this._poll(), POLL_INTERVAL);
    }
  }

  _getNowPlaying() {
    return new Promise((resolve) => {
      if (process.platform !== "win32") {
        resolve(null);
        return;
      }

      execFile(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", MEDIA_SCRIPT],
        { timeout: 8000, windowsHide: true },
        (err, stdout) => {
          if (err) {
            resolve(null);
            return;
          }
          try {
            const data = JSON.parse(stdout.trim());
            if (data.track) {
              resolve(data);
            } else {
              resolve(null);
            }
          } catch {
            resolve(null);
          }
        }
      );
    });
  }

  _sendScrobble(info) {
    if (!this.token || !this.serverUrl) return;

    const payload = JSON.stringify({
      track: info.track,
      artist: info.artist,
      album: info.album || undefined,
      source: "device-connector",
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

module.exports = { Scrobbler };
