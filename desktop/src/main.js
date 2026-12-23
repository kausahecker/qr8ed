const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, shell, globalShortcut } = require("electron");
const { autoUpdater } = require("electron-updater");
const path = require("path");
const { exec } = require("child_process");
const { promisify } = require("util");
const execAsync = promisify(exec);
const Store = require("electron-store");
const { Scrobbler } = require("./scrobbler");

const WEB_URL = "https://qr8ed.vercel.app";

function toSpotifyUri(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "open.spotify.com") return null;
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts.length >= 2) {
      return `spotify:${parts[0]}:${parts[1]}`;
    }
  } catch {}
  return null;
}

const store = new Store();
let mainWindow = null;
let tray = null;
let scrobbler = null;
let updateWindow = null;

function setupAutoUpdater() {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on("update-available", (info) => {
    console.log(`Update available: v${info.version}`);
    showUpdateOverlay(`Downloading update v${info.version}...`, 0);
  });

  autoUpdater.on("download-progress", (progress) => {
    const pct = Math.round(progress.percent);
    if (updateWindow && !updateWindow.isDestroyed()) {
      updateWindow.webContents.executeJavaScript(
        `document.getElementById('progress').style.width='${pct}%';` +
        `document.getElementById('status').textContent='Downloading... ${pct}%';`
      );
    }
  });

  autoUpdater.on("update-downloaded", (info) => {
    console.log(`Update downloaded: v${info.version}`);
    if (updateWindow && !updateWindow.isDestroyed()) {
      updateWindow.webContents.executeJavaScript(
        `document.getElementById('progress').style.width='100%';` +
        `document.getElementById('status').textContent='Installing update...';`
      );
    }
    setTimeout(() => {
      app.isQuitting = true;
      autoUpdater.quitAndInstall(false, true);
    }, 1500);
  });

  autoUpdater.on("error", (err) => {
    console.error("Auto-update error:", err.message);
    if (updateWindow && !updateWindow.isDestroyed()) {
      updateWindow.close();
      updateWindow = null;
    }
  });

  autoUpdater.checkForUpdates();
}

function showUpdateOverlay(statusText) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.hide();
  }

  updateWindow = new BrowserWindow({
    width: 420,
    height: 220,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    closable: false,
    alwaysOnTop: true,
    frame: false,
    transparent: true,
    icon: path.join(__dirname, "..", "assets", "icon.png"),
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  });

  const html = `<!DOCTYPE html>
<html><head><style>
  body { margin:0; font-family:'Segoe UI',sans-serif; background:rgba(10,10,12,0.95);
         color:#fff; display:flex; flex-direction:column; align-items:center;
         justify-content:center; height:100vh; border-radius:16px;
         border:1px solid rgba(255,255,255,0.1); -webkit-app-region:drag; }
  h2 { margin:0 0 4px; font-size:18px; font-weight:700; }
  .sub { color:rgba(255,255,255,0.5); font-size:12px; margin-bottom:20px; }
  #status { font-size:14px; margin-bottom:12px; color:rgba(255,255,255,0.8); }
  .bar { width:280px; height:6px; background:rgba(255,255,255,0.1); border-radius:3px; overflow:hidden; }
  #progress { height:100%; width:0%; background:#e11d48; border-radius:3px; transition:width 0.3s; }
</style></head><body>
  <h2>qr8ed Update</h2>
  <p class="sub">A required update is being installed</p>
  <p id="status">${statusText}</p>
  <div class="bar"><div id="progress"></div></div>
</body></html>`;

  updateWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    title: "qr8ed Device Connector",
    icon: path.join(__dirname, "..", "assets", "icon.png"),
    backgroundColor: "#0a0a0a",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.webContents.on("did-fail-load", (_event, errorCode, errorDescription, validatedURL) => {
    console.error(`Failed to load: ${errorCode} ${errorDescription} — ${validatedURL}`);
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        console.log("Retrying load...");
        mainWindow.loadURL(WEB_URL);
      }
    }, 3000);
  });

  mainWindow.loadURL(WEB_URL);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://accounts.google.com") || url.includes("oauth")) {
      return { action: "allow" };
    }
    shell.openExternal(toSpotifyUri(url) ?? url);
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (e, url) => {
    const parsed = new URL(url);
    if (parsed.hostname === "open.spotify.com") {
      e.preventDefault();
      shell.openExternal(toSpotifyUri(url) ?? url);
    }
  });

  mainWindow.webContents.on("did-finish-load", () => {
    extractSessionCookie();
  });

  mainWindow.webContents.on("did-navigate", () => {
    extractSessionCookie();
  });

  mainWindow.webContents.on("did-navigate-in-page", () => {
    extractSessionCookie();
  });

  mainWindow.on("close", (e) => {
    if (!app.isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });
}

async function extractSessionCookie() {
  if (!mainWindow) return;
  try {
    const secureCookies = await mainWindow.webContents.session.cookies.get({
      url: WEB_URL,
      name: "__Secure-next-auth.session-token",
    });
    const plainCookies = await mainWindow.webContents.session.cookies.get({
      url: WEB_URL,
      name: "next-auth.session-token",
    });
    const cookies = secureCookies.length > 0 ? secureCookies : plainCookies;
    if (cookies.length > 0) {
      const token = cookies[0].value;
      const cookieName = cookies[0].name;
      store.set("sessionToken", token);
      store.set("cookieName", cookieName);
      if (scrobbler) {
        scrobbler.setToken(token, cookieName);
      }
    }
  } catch {}
}

function createTray() {
  const iconPath = path.join(__dirname, "..", "assets", "tray-icon.png");
  let trayIcon;
  try {
    trayIcon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  } catch {
    trayIcon = nativeImage.createEmpty();
  }

  tray = new Tray(trayIcon);
  tray.setToolTip("qr8ed Device Connector");
  updateTrayMenu("Nothing playing");

  tray.on("double-click", () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function updateTrayMenu(nowPlaying) {
  if (!tray) return;
  const contextMenu = Menu.buildFromTemplate([
    { label: nowPlaying, enabled: false },
    { type: "separator" },
    {
      label: "Open qr8ed",
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    {
      label: scrobbler?.enabled ? "Pause Listening" : "Resume Listening",
      click: () => {
        if (scrobbler) {
          scrobbler.enabled = !scrobbler.enabled;
          updateTrayMenu(scrobbler.currentDisplay);
        }
      },
    },
    { type: "separator" },
    {
      label: "Quit",
      click: () => {
        app.isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(contextMenu);
}

function startScrobbler() {
  const token = store.get("sessionToken");
  const cookieName = store.get("cookieName") || "__Secure-next-auth.session-token";
  scrobbler = new Scrobbler(WEB_URL, token || null, cookieName);

  scrobbler.onTrackChange = (display) => {
    updateTrayMenu(display);
    if (tray) {
      tray.setToolTip(`qr8ed — ${display}`);
    }
  };

  scrobbler.start();
}

ipcMain.handle("get-scrobbler-status", () => {
  if (!scrobbler) return { enabled: false, nowPlaying: "Nothing playing", sessions: [] };
  return {
    enabled: scrobbler.enabled,
    nowPlaying: scrobbler.currentDisplay,
    sessions: scrobbler.currentSessions,
  };
});

ipcMain.handle("toggle-scrobbler", () => {
  if (scrobbler) {
    scrobbler.enabled = !scrobbler.enabled;
    updateTrayMenu(scrobbler.currentDisplay);
    return scrobbler.enabled;
  }
  return false;
});

ipcMain.handle("media-control", (_event, action) => {
  if (!scrobbler) return { success: false, error: "no_scrobbler" };
  return scrobbler.executeMediaControl(action);
});

ipcMain.handle("media-status", () => {
  if (!scrobbler) return null;
  return scrobbler.getFullStatus();
});

ipcMain.handle("media-timestamp", () => {
  if (!scrobbler) return null;
  return scrobbler.getTimestamp();
});

ipcMain.handle("media-seek", (_event, positionSeconds) => {
  if (!scrobbler) return { success: false, error: "no_scrobbler" };
  return scrobbler.executeMediaControl(`seek:${positionSeconds}`);
});

ipcMain.handle("media-volume", async (_event, level) => {
  if (!scrobbler) return { success: false, error: "no_scrobbler" };
  return scrobbler.setVolume(level);
});

ipcMain.handle("get-volume", async () => {
  if (!scrobbler) return null;
  return scrobbler.getVolume();
});

ipcMain.handle("get-active-audio-device", async () => {
  if (process.platform !== "win32") return null;
  const scriptPath = path.join(__dirname, "get-audio-device.ps1");
  try {
    const { stdout } = await execAsync(
      `powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "${scriptPath}"`,
      { timeout: 10000 }
    );
    const result = JSON.parse(stdout.trim());
    if (!result.name) return null;
    const lower = result.name.toLowerCase();
    let deviceType = "audio", icon = "🎵";
    if (lower.includes("buds") || lower.includes("earbud") || lower.includes("airpod")) {
      deviceType = "earbuds"; icon = "🎧";
    } else if (lower.includes("headphone") || lower.includes("hesh") || lower.includes("anc") || lower.includes("wh-")) {
      deviceType = "headphones"; icon = "🎧";
    } else if (lower.includes("speaker") || lower.includes("flip") || lower.includes("jbl") || lower.includes("sonos") || lower.includes("echo") || lower.includes("move")) {
      deviceType = "speaker"; icon = "🔊";
    } else if (lower.includes("car")) {
      deviceType = "car"; icon = "🚗";
    } else if (lower.includes("realtek") || lower.includes("high definition") || lower.includes("msi") || lower.includes("nahimic") || !result.isBluetooth) {
      deviceType = "computer"; icon = "💻";
    }
    const mac = result.deviceId.replace(/[^a-fA-F0-9]/g, "").slice(-12) || result.deviceId;
    return { mac, name: result.name, deviceType, icon, isBluetooth: result.isBluetooth };
  } catch {
    return null;
  }
});

ipcMain.handle("get-hostname", () => {
  return require("os").hostname();
});

function registerMediaShortcuts() {
  globalShortcut.register("CommandOrControl+Shift+Space", () => {
    if (scrobbler) scrobbler.executeMediaControl("playpause");
  });
  globalShortcut.register("CommandOrControl+Shift+Right", () => {
    if (scrobbler) scrobbler.executeMediaControl("next");
  });
  globalShortcut.register("CommandOrControl+Shift+Left", () => {
    if (scrobbler) scrobbler.executeMediaControl("prev");
  });
}

app.whenReady().then(() => {
  createWindow();
  createTray();
  startScrobbler();
  setupAutoUpdater();
  registerMediaShortcuts();

  app.on("activate", () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
});

app.on("before-quit", () => {
  app.isQuitting = true;
  globalShortcut.unregisterAll();
  if (scrobbler) scrobbler.stop();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
