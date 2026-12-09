"use client";

import { useEffect, useState, useCallback } from "react";
import { Bluetooth, RefreshCw, Headphones, Speaker, Car, Radio, Smartphone, Monitor, Trash2, Check, X, Plus, Globe } from "lucide-react";
import AppShell from "@/components/app-shell";

type Device = {
  id: string;
  mac: string;
  name: string;
  deviceType: string;
  icon: string;
  isAllowed: boolean;
  lastSeen: string;
  firstSeen: string;
  scrobbleCount: number;
  isNew?: boolean;
};

type ActiveDevice = {
  mac: string;
  name: string;
  deviceType: string;
  icon: string;
  isBluetooth: boolean;
};

type DesktopInfo = {
  installed: boolean;
  lastSeen?: string;
  device?: string;
};

type ClientInfo = {
  clientId: string;
  device: string | null;
  app: string | null;
  lastSeen: string;
};

const DEVICE_TYPES = [
  { value: "earbuds", label: "Earbuds" },
  { value: "headphones", label: "Headphones" },
  { value: "speaker", label: "Speaker" },
  { value: "computer", label: "Computer" },
  { value: "car", label: "Car Audio" },
  { value: "audio", label: "Audio Device" },
] as const;

function DeviceIcon({ type, className }: { type: string; className?: string }) {
  const cn = className ?? "h-5 w-5";
  switch (type) {
    case "earbuds":
    case "headphones":
      return <Headphones className={cn} />;
    case "speaker":
      return <Speaker className={cn} />;
    case "computer":
      return <Monitor className={cn} />;
    case "car":
      return <Car className={cn} />;
    case "phone":
      return <Smartphone className={cn} />;
    default:
      return <Radio className={cn} />;
  }
}

function timeAgo(ts: string) {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

function DeviceCard({
  device,
  onToggle,
  onDelete,
  onChangeType,
}: {
  device: Device;
  onToggle: () => void;
  onDelete: () => void;
  onChangeType: (type: string) => void;
}) {
  const [showTypeSelect, setShowTypeSelect] = useState(false);

  return (
    <div
      className={`rounded-xl ring-1 bg-surface p-4 transition-all ${
        device.isAllowed
          ? "ring-border hover:ring-accent/20"
          : "ring-border/50 opacity-60"
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-lg ${
              device.isAllowed ? "bg-accent/10 text-accent" : "bg-white/5 text-muted"
            }`}
          >
            <DeviceIcon type={device.deviceType} />
          </div>
          <div>
            <p className="text-sm font-medium">{device.name}</p>
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <button
                onClick={() => setShowTypeSelect(!showTypeSelect)}
                className="hover:text-accent transition-colors capitalize cursor-pointer"
              >
                {device.deviceType}
              </button>
              <span className="text-muted/30">·</span>
              <span>Last seen {timeAgo(device.lastSeen)}</span>
              {device.scrobbleCount > 0 && (
                <>
                  <span className="text-muted/30">·</span>
                  <span>{device.scrobbleCount} listen{device.scrobbleCount !== 1 ? "s" : ""}</span>
                </>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onToggle}
            className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ring-1 ${
              device.isAllowed
                ? "ring-green-500/30 bg-green-500/10 text-green-400 hover:bg-green-500/20"
                : "ring-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20"
            }`}
          >
            {device.isAllowed ? "Tracking" : "Ignored"}
          </button>
          <button
            onClick={onDelete}
            className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-red-400 hover:bg-red-500/10 transition-colors"
            title="Remove device"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {showTypeSelect && (
        <div className="mt-3 pt-3 border-t border-border flex items-center gap-2 flex-wrap">
          <span className="text-[10px] font-semibold text-muted uppercase tracking-wider mr-1">Type:</span>
          {DEVICE_TYPES.map((t) => (
            <button
              key={t.value}
              onClick={() => {
                onChangeType(t.value);
                setShowTypeSelect(false);
              }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ring-1 ${
                device.deviceType === t.value
                  ? "ring-accent/30 bg-accent/10 text-accent"
                  : "ring-border bg-transparent text-muted-foreground hover:ring-accent/20"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {device.isNew && (
        <div className="mt-3 pt-3 border-t border-border">
          <div className="flex items-center gap-2 text-xs text-amber-400">
            <Bluetooth className="h-3.5 w-3.5" />
            New device detected — allow tracking?
            <button
              onClick={onToggle}
              className="ml-auto rounded-full bg-green-500/10 ring-1 ring-green-500/30 p-1 hover:bg-green-500/20 transition-colors"
            >
              <Check className="h-3 w-3 text-green-400" />
            </button>
            <button
              onClick={() => {
                onToggle();
              }}
              className="rounded-full bg-red-500/10 ring-1 ring-red-500/30 p-1 hover:bg-red-500/20 transition-colors"
            >
              <X className="h-3 w-3 text-red-400" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function WindowsIcon({ className }: { className?: string }) {
  return (
    <svg className={className ?? "h-5 w-5"} viewBox="0 0 256 256">
      <path fill="#0078D4" d="M0 36.357L104.62 22.11l.045 100.914-104.57.595zm104.57 98.293l.076 101.002L.063 221.93l-.013-87.376zm12.85-114.952L255.996 0v123.49l-138.576 1.1zm138.576 112.725L255.95 256l-138.53-19.064-.16-99.608z"/>
    </svg>
  );
}

export default function ConnectionsPage() {
  const [tab, setTab] = useState<"clients" | "devices">("clients");

  // Clients tab state
  const [desktop, setDesktop] = useState<DesktopInfo | null>(null);
  const [clients, setClients] = useState<ClientInfo[]>([]);

  // Devices tab state
  const [devices, setDevices] = useState<Device[]>([]);
  const [devicesLoading, setDevicesLoading] = useState(true);
  const [isDesktop, setIsDesktop] = useState(false);
  const [activeDevice, setActiveDevice] = useState<ActiveDevice | null>(null);
  const [checking, setChecking] = useState(false);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    setIsDesktop(!!window.deviceConnector);
  }, []);

  // Fetch clients/connections
  useEffect(() => {
    fetch("/api/connections")
      .then((r) => r.json())
      .then((d) => {
        setDesktop(d.desktop ?? { installed: false });
        setClients(d.clients ?? []);
      })
      .catch(() => setDesktop({ installed: false }));
  }, []);

  // Fetch devices
  const fetchDevices = useCallback(async () => {
    try {
      const res = await fetch("/api/devices");
      const data = await res.json();
      setDevices(data.devices ?? []);
    } catch { /* ignore */ }
    setDevicesLoading(false);
  }, []);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  const checkActiveDevice = useCallback(async () => {
    setChecking(true);
    try {
      const connector = (window as unknown as { deviceConnector?: { getActiveAudioDevice: () => Promise<ActiveDevice | null> } }).deviceConnector;
      if (!connector?.getActiveAudioDevice) return;
      const device = await connector.getActiveAudioDevice();
      setActiveDevice(device);
    } catch { /* ignore */ }
    setChecking(false);
  }, []);

  useEffect(() => {
    if (isDesktop) checkActiveDevice();
  }, [isDesktop, checkActiveDevice]);

  const addActiveDevice = async () => {
    if (!activeDevice) return;
    setAdding(true);
    try {
      await fetch("/api/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync", devices: [activeDevice] }),
      });
      await fetchDevices();
      setActiveDevice(null);
    } catch { /* ignore */ }
    setAdding(false);
  };

  const toggleDevice = async (id: string, currentAllowed: boolean) => {
    try {
      await fetch("/api/devices", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isAllowed: !currentAllowed }),
      });
      setDevices((prev) =>
        prev.map((d) => (d.id === id ? { ...d, isAllowed: !currentAllowed } : d))
      );
    } catch { /* ignore */ }
  };

  const deleteDevice = async (id: string) => {
    try {
      await fetch(`/api/devices?id=${id}`, { method: "DELETE" });
      setDevices((prev) => prev.filter((d) => d.id !== id));
    } catch { /* ignore */ }
  };

  const changeType = async (id: string, deviceType: string) => {
    const iconMap: Record<string, string> = {
      earbuds: "🎧",
      headphones: "🎧",
      speaker: "🔊",
      computer: "💻",
      car: "🚗",
      audio: "🎵",
    };
    try {
      await fetch("/api/devices", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, deviceType, icon: iconMap[deviceType] ?? "📡" }),
      });
      setDevices((prev) =>
        prev.map((d) =>
          d.id === id ? { ...d, deviceType, icon: iconMap[deviceType] ?? "📡" } : d
        )
      );
    } catch { /* ignore */ }
  };

  const audioDevices = devices.filter((d) =>
    ["earbuds", "headphones", "speaker", "computer", "car", "audio"].includes(d.deviceType)
  );

  const alreadyAdded = activeDevice
    ? devices.some((d) => d.name === activeDevice.name || d.mac === activeDevice.mac)
    : false;

  const isInstalled = desktop?.installed;

  return (
    <AppShell>
      <div className="p-4 sm:p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Connections</h2>
            <p className="text-xs text-muted-foreground mt-1">
              Your clients, services, and audio devices
            </p>
          </div>
          {tab === "devices" && isDesktop && (
            <button
              onClick={checkActiveDevice}
              disabled={checking}
              className="flex items-center gap-2 rounded-lg ring-1 ring-border/50 px-3 py-2 text-[12px] font-medium text-muted-foreground transition-colors hover:text-accent hover:ring-accent/30 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`} />
              Refresh
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 rounded-xl bg-white/[0.03] ring-1 ring-border/50 p-1 mb-6 w-fit">
          <button
            onClick={() => setTab("clients")}
            className={`rounded-lg px-4 py-2 text-[13px] font-medium transition-all ${
              tab === "clients"
                ? "bg-accent/10 text-accent ring-1 ring-accent/20"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Clients
          </button>
          <button
            onClick={() => setTab("devices")}
            className={`rounded-lg px-4 py-2 text-[13px] font-medium transition-all ${
              tab === "devices"
                ? "bg-accent/10 text-accent ring-1 ring-accent/20"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Devices
          </button>
        </div>

        {/* Clients Tab */}
        {tab === "clients" && (
          <div className="flex flex-col gap-6 max-w-lg">
            {/* Your Clients */}
            <div>
              <p className="text-[10px] font-semibold text-muted uppercase tracking-wider mb-3">Your Clients</p>
              <div className="flex flex-col gap-3">
                {/* Windows clients — one card per device */}
                {clients.length > 0 ? (
                  clients.map((c) => (
                    <div key={c.clientId} className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#0078D420" }}>
                            <WindowsIcon />
                          </div>
                          <div>
                            <p className="text-sm font-medium">qr8ed for Windows</p>
                            <p className="text-[11px] text-muted-foreground">
                              Last active {timeAgo(c.lastSeen)}
                            </p>
                          </div>
                        </div>
                        <span className="rounded-full ring-1 ring-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-medium text-green-400">
                          Active
                        </span>
                      </div>
                    </div>
                  ))
                ) : isInstalled ? (
                  <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#0078D420" }}>
                          <WindowsIcon />
                        </div>
                        <div>
                          <p className="text-sm font-medium">qr8ed for Windows</p>
                          <p className="text-[11px] text-muted-foreground">
                            Last active {desktop?.lastSeen ? timeAgo(desktop.lastSeen) : "recently"}
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full ring-1 ring-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-medium text-green-400">
                        Active
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#0078D420" }}>
                          <WindowsIcon />
                        </div>
                        <div>
                          <p className="text-sm font-medium">qr8ed for Windows</p>
                          <p className="text-[11px] text-muted-foreground">Desktop app with activity tracking</p>
                        </div>
                      </div>
                      <a
                        href="/download"
                        className="rounded-full ring-1 ring-accent/30 px-3 py-1 text-[11px] font-medium text-accent transition-colors hover:bg-accent/10"
                      >
                        Download
                      </a>
                    </div>
                  </div>
                )}

                {/* Web client */}
                <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
                        <Globe className="h-5 w-5 text-accent" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">qr8ed Web</p>
                        <p className="text-[11px] text-muted-foreground">Browser-based client</p>
                      </div>
                    </div>
                    <span className="rounded-full ring-1 ring-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-medium text-green-400">
                      Active
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Services */}
            <div>
              <p className="text-[10px] font-semibold text-muted uppercase tracking-wider mb-3">Services</p>
              <div className="flex flex-col gap-3">
                {/* Spotify */}
                <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#1DB95420" }}>
                        <img src="/icons/spotify.svg" alt="Spotify" className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">Spotify</p>
                        <p className="text-[11px] text-muted-foreground">Activity tracking &amp; playlist import</p>
                      </div>
                    </div>
                    <span className="rounded-full ring-1 ring-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-medium text-green-400">
                      Built-in
                    </span>
                  </div>
                </div>

                {/* Genius */}
                <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#FFFF6420" }}>
                        <img src="/icons/genius.svg" alt="Genius" className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">Genius</p>
                        <p className="text-[11px] text-muted-foreground">Lyrics, credits &amp; annotations</p>
                      </div>
                    </div>
                    <span className="rounded-full ring-1 ring-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-medium text-green-400">
                      Built-in
                    </span>
                  </div>
                </div>

                {/* Apple Music */}
                <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#FA233B20" }}>
                        <img src="/icons/applemusic.svg" alt="Apple Music" className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">Apple Music</p>
                        <p className="text-[11px] text-muted-foreground">Artwork, links &amp; metadata</p>
                      </div>
                    </div>
                    <span className="rounded-full ring-1 ring-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-medium text-green-400">
                      Built-in
                    </span>
                  </div>
                </div>

                {/* Deezer */}
                <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#A238FF20" }}>
                        <img src="/icons/deezer.svg" alt="Deezer" className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">Deezer</p>
                        <p className="text-[11px] text-muted-foreground">Track previews, links &amp; metadata</p>
                      </div>
                    </div>
                    <span className="rounded-full ring-1 ring-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-medium text-green-400">
                      Built-in
                    </span>
                  </div>
                </div>

                {/* LRCLIB */}
                <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#1a1a5e20" }}>
                        <img src="/icons/lrclib.png" alt="LRCLIB" className="h-6 w-6 rounded" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">LRCLIB</p>
                        <p className="text-[11px] text-muted-foreground">Synced &amp; live lyrics</p>
                      </div>
                    </div>
                    <span className="rounded-full ring-1 ring-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-medium text-green-400">
                      Built-in
                    </span>
                  </div>
                </div>

                {/* MusicBrainz */}
                <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#BA478F20" }}>
                        <img src="/icons/musicbrainz.svg" alt="MusicBrainz" className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">MusicBrainz</p>
                        <p className="text-[11px] text-muted-foreground">Music database &amp; fallback artwork</p>
                      </div>
                    </div>
                    <span className="rounded-full ring-1 ring-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-medium text-green-400">
                      Built-in
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Devices Tab */}
        {tab === "devices" && (
          <div>
            {isDesktop && activeDevice && !alreadyAdded && (
              <div className="mb-6 rounded-xl ring-1 ring-accent/30 bg-accent/5 p-4 max-w-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10 text-accent">
                      <DeviceIcon type={activeDevice.deviceType} />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{activeDevice.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        Currently active{activeDevice.isBluetooth ? " via Bluetooth" : ""}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={addActiveDevice}
                    disabled={adding}
                    className="flex items-center gap-1.5 rounded-lg bg-accent/10 ring-1 ring-accent/30 px-3 py-2 text-[12px] font-medium text-accent transition-colors hover:bg-accent/20 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {adding ? "Adding…" : "Add Device"}
                  </button>
                </div>
              </div>
            )}

            {isDesktop && activeDevice && alreadyAdded && (
              <div className="mb-6 rounded-xl ring-1 ring-green-500/20 bg-green-500/5 p-3 max-w-lg">
                <div className="flex items-center gap-2 text-[12px] text-green-400">
                  <Check className="h-3.5 w-3.5" />
                  <span className="font-medium">{activeDevice.name}</span>
                  <span className="text-green-400/60">— already added</span>
                </div>
              </div>
            )}

            {devicesLoading ? (
              <div className="flex items-center gap-2 text-muted text-sm py-8 justify-center">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-accent" />
                Loading devices…
              </div>
            ) : audioDevices.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/10 mb-4">
                  <Headphones className="h-8 w-8 text-accent" />
                </div>
                <h3 className="text-sm font-medium mb-1">No devices yet</h3>
                <p className="text-xs text-muted-foreground max-w-xs">
                  {isDesktop
                    ? "Your current audio output device will appear here. Click refresh to detect it, then add it."
                    : "Open qr8ed on the desktop app to detect your audio output device. Once added, you can manage devices here."}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3 max-w-lg">
                {audioDevices.map((device) => (
                  <DeviceCard
                    key={device.id}
                    device={device}
                    onToggle={() => toggleDevice(device.id, device.isAllowed)}
                    onDelete={() => deleteDevice(device.id)}
                    onChangeType={(type) => changeType(device.id, type)}
                  />
                ))}

                <div className="mt-4 rounded-xl ring-1 ring-border/50 bg-surface/50 p-4">
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    <span className="font-semibold text-muted">How it works:</span>{" "}
                    Connect an audio device to your computer, then open this page on the desktop app to add it.
                    When a tracked device is active during playback, your activity is tagged with that device.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
