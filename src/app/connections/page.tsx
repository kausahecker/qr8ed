"use client";

import { useEffect, useState, useCallback } from "react";
import { RefreshCw, Headphones, Speaker, Car, Radio, Smartphone, Monitor, Trash2, Check, X, Plus, Globe } from "lucide-react";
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


function WindowsIcon({ className }: { className?: string }) {
  return (
    <svg className={className ?? "h-5 w-5"} viewBox="0 0 256 256">
      <path fill="#0078D4" d="M0 36.357L104.62 22.11l.045 100.914-104.57.595zm104.57 98.293l.076 101.002L.063 221.93l-.013-87.376zm12.85-114.952L255.996 0v123.49l-138.576 1.1zm138.576 112.725L255.95 256l-138.53-19.064-.16-99.608z"/>
    </svg>
  );
}

function LaptopSvg({ className }: { className?: string }) {
  return (
    <svg className={className ?? "h-16 w-16"} viewBox="0 0 80 56" fill="none">
      {/* Screen */}
      <rect x="12" y="2" width="56" height="36" rx="3" fill="#1a1a1a" stroke="#3a3a3a" strokeWidth="1.5" />
      <rect x="16" y="6" width="48" height="28" rx="1" fill="#0d0d0d" />
      {/* Screen glow */}
      <rect x="18" y="8" width="44" height="24" rx="1" fill="#111" />
      {/* Webcam dot */}
      <circle cx="40" cy="4.5" r="1" fill="#333" />
      {/* Base */}
      <path d="M6 40 L12 38 L68 38 L74 40 L74 44 C74 45.1 73.1 46 72 46 L8 46 C6.9 46 6 45.1 6 44 Z" fill="#1a1a1a" stroke="#3a3a3a" strokeWidth="1.5" />
      {/* Trackpad */}
      <rect x="30" y="41" width="20" height="3" rx="1" fill="#222" />
    </svg>
  );
}


function DevicesSignalChain({
  clients,
  devices,
  audioDevices,
  devicesLoading,
  isDesktop,
  activeDevice,
  alreadyAdded,
  adding,
  checking,
  addActiveDevice,
  checkActiveDevice,
  toggleDevice,
  deleteDevice,
  changeType,
  fetchDevices,
}: {
  clients: ClientInfo[];
  devices: Device[];
  audioDevices: Device[];
  devicesLoading: boolean;
  isDesktop: boolean;
  activeDevice: ActiveDevice | null;
  alreadyAdded: boolean;
  adding: boolean;
  checking: boolean;
  addActiveDevice: () => void;
  checkActiveDevice: () => void;
  toggleDevice: (id: string, allowed: boolean) => void;
  deleteDevice: (id: string) => void;
  changeType: (id: string, type: string) => void;
  fetchDevices: () => Promise<void>;
}) {
  const [expandedSlot, setExpandedSlot] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState("headphones");
  const [addingManual, setAddingManual] = useState(false);

  const computerName = clients[0]?.device || "Your Computer";
  const handleAddManual = async () => {
    if (!newName.trim()) return;
    setAddingManual(true);
    const iconMap: Record<string, string> = { earbuds: "🎧", headphones: "🎧", speaker: "🔊", computer: "💻", car: "🚗", audio: "🎵" };
    try {
      await fetch("/api/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "sync",
          devices: [{
            mac: `manual_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            name: newName.trim(),
            deviceType: newType,
            icon: iconMap[newType] ?? "📡",
          }],
        }),
      });
      await fetchDevices();
      setNewName("");
      setShowAddForm(false);
    } catch { /* ignore */ }
    setAddingManual(false);
  };

  if (devicesLoading) {
    return (
      <div className="flex items-center gap-2 text-muted text-sm py-8 justify-center">
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-accent" />
        Loading devices…
      </div>
    );
  }

  return (
    <div>
      {/* Detected device prompt (desktop only) */}
      {isDesktop && activeDevice && !alreadyAdded && (
        <div className="mb-6 rounded-xl ring-1 ring-accent/30 bg-accent/5 p-4 max-w-2xl">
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
        <div className="mb-6 rounded-xl ring-1 ring-green-500/20 bg-green-500/5 p-3 max-w-2xl">
          <div className="flex items-center gap-2 text-[12px] text-green-400">
            <Check className="h-3.5 w-3.5" />
            <span className="font-medium">{activeDevice.name}</span>
            <span className="text-green-400/60">— already added</span>
          </div>
        </div>
      )}

      {/* Signal Chain Visualization */}
      <div className="flex flex-col lg:flex-row items-center lg:items-start gap-0 lg:gap-0 max-w-4xl">

        {/* SOURCE — Laptop */}
        <div className="flex flex-col items-center shrink-0 lg:mt-8">
          <div className="rounded-2xl ring-1 ring-border bg-surface p-5 flex flex-col items-center gap-2 w-40">
            <LaptopSvg className="h-14 w-14 opacity-80" />
            <p className="text-xs font-semibold text-foreground truncate max-w-full">{computerName}</p>
            <p className="text-[10px] text-muted uppercase tracking-wider font-semibold">Source</p>
          </div>

          {/* Cable down (mobile) / right (desktop) */}
          <div className="lg:hidden w-px h-8 border-l-2 border-dashed border-accent/30" />
        </div>

        {/* Cable left-to-mixer (desktop) */}
        <div className="hidden lg:flex items-center self-center mt-16">
          <svg width="48" height="2" className="overflow-visible">
            <line x1="0" y1="1" x2="48" y2="1" stroke="rgba(var(--accent-rgb, 200,160,100),0.3)" strokeWidth="2" strokeDasharray="6 4" />
          </svg>
        </div>

        {/* MIXER */}
        <div className="flex flex-col items-center shrink-0 relative">
          <div className="rounded-2xl ring-1 ring-border bg-[#0a0a0a] overflow-hidden min-w-[220px]">
            {/* Mixer header */}
            <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex gap-0.5">
                  <div className="w-1.5 h-3 rounded-sm bg-accent/60" />
                  <div className="w-1.5 h-4 rounded-sm bg-accent/40" />
                  <div className="w-1.5 h-5 rounded-sm bg-accent/70" />
                  <div className="w-1.5 h-3 rounded-sm bg-accent/50" />
                </div>
                <span className="text-[10px] font-bold text-muted uppercase tracking-[0.2em]">Mixer</span>
              </div>
              <span className="text-[9px] font-mono text-muted/50">{audioDevices.length} CH</span>
            </div>

            {/* Channel Slots */}
            <div className="p-3 flex flex-col gap-2">
              {audioDevices.map((device, i) => {
                const isExpanded = expandedSlot === device.id;
                return (
                  <div key={device.id}>
                    <button
                      onClick={() => setExpandedSlot(isExpanded ? null : device.id)}
                      className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 transition-all text-left ring-1 ${
                        device.isAllowed
                          ? "ring-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04] hover:ring-accent/20"
                          : "ring-white/[0.04] bg-white/[0.01] opacity-50 hover:opacity-70"
                      }`}
                    >
                      <span className="text-[10px] font-mono text-muted/40 w-5 shrink-0 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                      <div className={`flex h-7 w-7 items-center justify-center rounded-md shrink-0 ${device.isAllowed ? "bg-accent/10 text-accent" : "bg-white/5 text-muted"}`}>
                        <DeviceIcon type={device.deviceType} className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium truncate">{device.name}</p>
                        <p className="text-[10px] text-muted-foreground capitalize">{device.deviceType}</p>
                      </div>
                      <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${device.isAllowed ? "bg-green-500 shadow-[0_0_6px_rgba(34,197,94,0.4)]" : "bg-red-500/60"}`} />
                    </button>

                    {/* Expanded controls */}
                    {isExpanded && (
                      <div className="mt-1.5 ml-8 mr-1 rounded-lg bg-white/[0.02] ring-1 ring-white/[0.06] p-3 flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-semibold text-muted uppercase tracking-wider">Status</span>
                          <button
                            onClick={() => toggleDevice(device.id, device.isAllowed)}
                            className={`rounded-full px-3 py-1 text-[10px] font-medium transition-colors ring-1 ${
                              device.isAllowed
                                ? "ring-green-500/30 bg-green-500/10 text-green-400 hover:bg-green-500/20"
                                : "ring-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20"
                            }`}
                          >
                            {device.isAllowed ? "Tracking" : "Ignored"}
                          </button>
                        </div>

                        <div>
                          <span className="text-[10px] font-semibold text-muted uppercase tracking-wider block mb-1.5">Type</span>
                          <div className="flex flex-wrap gap-1">
                            {DEVICE_TYPES.map((t) => (
                              <button
                                key={t.value}
                                onClick={() => changeType(device.id, t.value)}
                                className={`rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors ring-1 ${
                                  device.deviceType === t.value
                                    ? "ring-accent/30 bg-accent/10 text-accent"
                                    : "ring-border bg-transparent text-muted-foreground hover:ring-accent/20"
                                }`}
                              >
                                {t.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t border-white/[0.04]">
                          <span className="text-[10px] text-muted-foreground">
                            {device.scrobbleCount > 0 ? `${device.scrobbleCount} listen${device.scrobbleCount !== 1 ? "s" : ""}` : "No listens yet"}
                            {" · "}Last seen {timeAgo(device.lastSeen)}
                          </span>
                          <button
                            onClick={() => { deleteDevice(device.id); setExpandedSlot(null); }}
                            className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                            title="Remove device"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Empty slot / Add button */}
              <button
                onClick={() => setShowAddForm(true)}
                className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 transition-all text-left ring-1 ring-dashed ring-white/[0.06] hover:ring-accent/20 hover:bg-white/[0.02] group"
              >
                <span className="text-[10px] font-mono text-muted/30 w-5 shrink-0 tabular-nums">{String(audioDevices.length + 1).padStart(2, "0")}</span>
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-white/[0.03] group-hover:bg-accent/10 transition-colors">
                  <Plus className="h-3.5 w-3.5 text-muted group-hover:text-accent transition-colors" />
                </div>
                <span className="text-xs text-muted group-hover:text-accent transition-colors">Add device</span>
              </button>
            </div>
          </div>

          {/* Cable down (mobile) */}
          <div className="lg:hidden w-px h-6 border-l-2 border-dashed border-accent/30" />
        </div>

        {/* Cable mixer-to-outputs (desktop) */}
        <div className="hidden lg:flex items-start self-stretch flex-col justify-center mt-8">
          {audioDevices.length > 0 ? audioDevices.map((_, i) => (
            <div key={i} className="flex items-center" style={{ height: 48, marginTop: i === 0 ? 44 : 0 }}>
              <svg width="40" height="2" className="overflow-visible">
                <line x1="0" y1="1" x2="40" y2="1" stroke="rgba(var(--accent-rgb, 200,160,100),0.3)" strokeWidth="2" strokeDasharray="6 4" />
              </svg>
            </div>
          )) : (
            <div className="flex items-center mt-16">
              <svg width="40" height="2" className="overflow-visible">
                <line x1="0" y1="1" x2="40" y2="1" stroke="rgba(100,100,100,0.2)" strokeWidth="2" strokeDasharray="6 4" />
              </svg>
            </div>
          )}
        </div>

        {/* OUTPUT DEVICES */}
        <div className="flex flex-col gap-3 shrink-0 lg:mt-10">
          {audioDevices.length > 0 ? audioDevices.map((device) => (
            <div
              key={device.id}
              className={`flex items-center gap-3 rounded-xl ring-1 bg-surface px-4 py-3 w-48 transition-all ${
                device.isAllowed ? "ring-border hover:ring-accent/20" : "ring-border/50 opacity-50"
              }`}
            >
              <div className={`flex h-9 w-9 items-center justify-center rounded-lg shrink-0 ${device.isAllowed ? "bg-accent/10 text-accent" : "bg-white/5 text-muted"}`}>
                <DeviceIcon type={device.deviceType} className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium truncate">{device.name}</p>
                <p className="text-[10px] text-muted-foreground capitalize">{device.deviceType}</p>
              </div>
            </div>
          )) : (
            <div className="flex items-center gap-3 rounded-xl ring-1 ring-dashed ring-border/50 bg-surface/50 px-4 py-3 w-48">
              <Headphones className="h-5 w-5 text-muted/30 shrink-0" />
              <p className="text-[11px] text-muted/50">No outputs</p>
            </div>
          )}
        </div>
      </div>

      {/* Add Device Modal */}
      {showAddForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowAddForm(false)} />
          <div className="relative z-10 w-full max-w-sm mx-4 rounded-2xl bg-surface ring-1 ring-border shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h3 className="text-sm font-bold tracking-tight">Add Device</h3>
              <button onClick={() => setShowAddForm(false)} className="text-muted-foreground hover:text-foreground transition-colors p-1.5 rounded-lg hover:bg-white/[0.04]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 flex flex-col gap-4">
              <div>
                <label className="text-[10px] font-semibold text-muted uppercase tracking-wider block mb-1.5">Device Name</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Sony WH-1000XM5"
                  autoFocus
                  className="w-full rounded-lg bg-background py-2 px-3 text-sm text-foreground placeholder:text-muted ring-1 ring-border outline-none transition-all focus:ring-accent"
                  onKeyDown={(e) => { if (e.key === "Enter") handleAddManual(); }}
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-muted uppercase tracking-wider block mb-1.5">Type</label>
                <div className="flex flex-wrap gap-1.5">
                  {DEVICE_TYPES.map((t) => (
                    <button
                      key={t.value}
                      onClick={() => setNewType(t.value)}
                      className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium transition-colors ring-1 ${
                        newType === t.value
                          ? "ring-accent/30 bg-accent/10 text-accent"
                          : "ring-border bg-transparent text-muted-foreground hover:ring-accent/20"
                      }`}
                    >
                      <DeviceIcon type={t.value} className="h-3 w-3" />
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <button
                onClick={handleAddManual}
                disabled={!newName.trim() || addingManual}
                className="w-full rounded-lg bg-accent py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {addingManual ? "Adding…" : "Add to Mixer"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* How it works */}
      <div className="mt-8 max-w-2xl rounded-xl ring-1 ring-border/50 bg-surface/50 p-4">
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          <span className="font-semibold text-muted">Signal chain:</span>{" "}
          Your computer sends audio through the mixer to your output devices. Add any device — headphones, speakers, car audio — and track which one you&apos;re listening on. Click a channel slot to change its type, toggle tracking, or remove it.
        </p>
      </div>
    </div>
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

        {/* Devices Tab — Signal Chain */}
        {tab === "devices" && (
          <DevicesSignalChain
            clients={clients}
            devices={devices}
            audioDevices={audioDevices}
            devicesLoading={devicesLoading}
            isDesktop={isDesktop}
            activeDevice={activeDevice}
            alreadyAdded={alreadyAdded}
            adding={adding}
            checking={checking}
            addActiveDevice={addActiveDevice}
            checkActiveDevice={checkActiveDevice}
            toggleDevice={toggleDevice}
            deleteDevice={deleteDevice}
            changeType={changeType}
            fetchDevices={fetchDevices}
          />
        )}
      </div>
    </AppShell>
  );
}
