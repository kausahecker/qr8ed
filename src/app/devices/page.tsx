"use client";

import { useEffect, useState, useCallback } from "react";
import { Bluetooth, RefreshCw, Headphones, Speaker, Car, Radio, Smartphone, Trash2, Check, X, Plus } from "lucide-react";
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

const DEVICE_TYPES = [
  { value: "earbuds", label: "Earbuds" },
  { value: "headphones", label: "Headphones" },
  { value: "speaker", label: "Speaker" },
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
                  <span>{device.scrobbleCount} scrobble{device.scrobbleCount !== 1 ? "s" : ""}</span>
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

type ActiveDevice = {
  mac: string;
  name: string;
  deviceType: string;
  icon: string;
  isBluetooth: boolean;
};

export default function DevicesPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDesktop, setIsDesktop] = useState(false);
  const [activeDevice, setActiveDevice] = useState<ActiveDevice | null>(null);
  const [checking, setChecking] = useState(false);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    setIsDesktop(!!window.deviceConnector);
  }, []);

  const fetchDevices = useCallback(async () => {
    try {
      const res = await fetch("/api/devices");
      const data = await res.json();
      setDevices(data.devices ?? []);
    } catch { /* ignore */ }
    setLoading(false);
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
    ["earbuds", "headphones", "speaker", "car", "audio"].includes(d.deviceType)
  );

  const alreadyAdded = activeDevice
    ? devices.some((d) => d.name === activeDevice.name || d.mac === activeDevice.mac)
    : false;

  return (
    <AppShell>
      <div className="p-4 sm:p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Devices</h2>
            <p className="text-xs text-muted-foreground mt-1">
              Audio devices that qr8ed tracks your listening on
            </p>
          </div>
          {isDesktop && (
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
                    Currently connected {activeDevice.isBluetooth ? "via Bluetooth" : ""}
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

        {loading ? (
          <div className="flex items-center gap-2 text-muted text-sm py-8 justify-center">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-accent" />
            Loading devices…
          </div>
        ) : audioDevices.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/10 mb-4">
              <Bluetooth className="h-8 w-8 text-accent" />
            </div>
            <h3 className="text-sm font-medium mb-1">No devices yet</h3>
            <p className="text-xs text-muted-foreground max-w-xs">
              {isDesktop
                ? activeDevice
                  ? "Your connected device is shown above — click \"Add Device\" to start tracking it."
                  : "Connect a Bluetooth audio device to your computer, then come back here to add it."
                : "Open qr8ed on the desktop app while a Bluetooth device is connected to add it. Once added, you can manage devices here."}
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
                Connect a Bluetooth audio device to your computer, then add it here.
                When a tracked device is active during playback, your scrobbles are tagged with that device.
                You can change the device type or disable tracking for any device.
              </p>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
