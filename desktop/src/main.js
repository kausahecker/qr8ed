const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, shell } = require("electron");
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
      label: scrobbler?.enabled ? "Pause Scrobbling" : "Resume Scrobbling",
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

ipcMain.handle("scan-bluetooth-devices", async () => {
  if (process.platform !== "win32") return [];
  const script = `
$devices = @()
$btPath = 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\BTHPORT\\Parameters\\Devices'
if (Test-Path $btPath) {
  Get-ChildItem $btPath | ForEach-Object {
    $mac = $_.PSChildName
    $props = Get-ItemProperty $_.PSPath
    $nameBytes = $props.Name
    $name = if ($nameBytes -is [byte[]]) {
      [System.Text.Encoding]::UTF8.GetString($nameBytes).TrimEnd([char]0)
    } elseif ($nameBytes) { [string]$nameBytes } else { '' }
    $cod = if ($props.COD) { [int]$props.COD } else { 0 }
    $devices += @{ mac = $mac; name = $name; cod = $cod }
  }
}
$devices | ConvertTo-Json -Compress
`.trim();
  try {
    const { stdout } = await execAsync(
      `powershell.exe -NoProfile -NonInteractive -Command "${script.replace(/"/g, '\\"').replace(/\n/g, "; ")}"`,
      { timeout: 10000 }
    );
    const raw = JSON.parse(stdout.trim());
    const items = Array.isArray(raw) ? raw : [raw];
    return items.filter((d) => d.name && d.cod > 0).map((d) => {
      const majorClass = (d.cod >> 8) & 0x1f;
      const minorClass = (d.cod >> 2) & 0x3f;
      let type = "unknown", icon = "📡";
      if (majorClass === 0x04) {
        switch (minorClass) {
          case 0x01: type = "earbuds"; icon = "🎧"; break;
          case 0x02: type = "headphones"; icon = "🎧"; break;
          case 0x05: type = "speaker"; icon = "🔊"; break;
          case 0x06: type = "headphones"; icon = "🎧"; break;
          case 0x07: type = "speaker"; icon = "🔊"; break;
          case 0x08: type = "car"; icon = "🚗"; break;
          case 0x0a: type = "speaker"; icon = "🔊"; break;
          default: type = "audio"; icon = "🎵"; break;
        }
      }
      return { mac: d.mac, name: d.name, deviceType: type, icon };
    }).filter((d) => ["earbuds", "headphones", "speaker", "car", "audio"].includes(d.deviceType));
  } catch {
    return [];
  }
});

app.whenReady().then(() => {
  createWindow();
  createTray();
  startScrobbler();

  app.on("activate", () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
});

app.on("before-quit", () => {
  app.isQuitting = true;
  if (scrobbler) scrobbler.stop();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
