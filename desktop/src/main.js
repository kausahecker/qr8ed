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

ipcMain.handle("get-active-audio-device", async () => {
  if (process.platform !== "win32") return null;
  const script = `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
class MMDeviceEnumeratorClass {}
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),
 InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
  int EnumAudioEndpoints(int dataFlow, int stateMask, out IntPtr devices);
  int GetDefaultAudioEndpoint(int dataFlow, int role, out IntPtr device);
}
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"),
 InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
  int Activate(ref Guid iid, int ctx, IntPtr p, out IntPtr iface);
  int OpenPropertyStore(int access, out IntPtr props);
  int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
}
[ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"),
 InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPropertyStore {
  int GetCount(out int count);
  int GetAt(int index, out Guid key);
  int GetValue(ref PropertyKey key, out PropVariant val);
}
[StructLayout(LayoutKind.Sequential)]
struct PropertyKey { public Guid fmtid; public int pid; }
[StructLayout(LayoutKind.Sequential)]
struct PropVariant {
  public ushort vt; ushort r1; ushort r2; ushort r3;
  public IntPtr data; IntPtr p2;
}
'@ -ErrorAction SilentlyContinue
$enum = New-Object MMDeviceEnumeratorClass
$e = [IMMDeviceEnumerator]$enum
$dev = [IntPtr]::Zero
$hr = $e.GetDefaultAudioEndpoint(0, 1, [ref]$dev)
if ($hr -ne 0 -or $dev -eq [IntPtr]::Zero) { Write-Output '{}'; exit }
$d = [IMMDevice][System.Runtime.InteropServices.Marshal]::GetObjectForIUnknown($dev)
$id = ''
$d.GetId([ref]$id)
$ps = [IntPtr]::Zero
$d.OpenPropertyStore(0, [ref]$ps)
$store = [IPropertyStore][System.Runtime.InteropServices.Marshal]::GetObjectForIUnknown($ps)
$nameKey = New-Object PropertyKey
$nameKey.fmtid = [Guid]'A45C254E-DF1C-4EFD-8020-67D146A850E0'
$nameKey.pid = 14
$val = New-Object PropVariant
$store.GetValue([ref]$nameKey, [ref]$val)
$name = if ($val.vt -eq 31 -and $val.data -ne [IntPtr]::Zero) {
  [System.Runtime.InteropServices.Marshal]::PtrToStringUni($val.data)
} else { '' }
$isBt = $id -match '\\{.*BTHENUM.*\\}|BTHHF|BTH'
@{ name = $name; isBluetooth = [bool]$isBt; deviceId = $id } | ConvertTo-Json -Compress
`.trim();
  try {
    const { stdout } = await execAsync(
      `powershell.exe -NoProfile -NonInteractive -Command "${script.replace(/"/g, '\\"').replace(/\n/g, "; ")}"`,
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
    }
    const mac = result.deviceId.replace(/[^a-fA-F0-9]/g, "").slice(-12) || result.deviceId;
    return { mac, name: result.name, deviceType, icon, isBluetooth: result.isBluetooth };
  } catch {
    return null;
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
