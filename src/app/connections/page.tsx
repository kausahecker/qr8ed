"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { RefreshCw, Headphones, Speaker, Car, Radio, Smartphone, Monitor, Trash2, Check, Plus, Globe } from "lucide-react";
import {
  ReactFlow,
  Background,
  type Node,
  type Edge,
  type NodeProps,
  Handle,
  Position,
  useNodesState,
  useEdgesState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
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

type WindowsInfo = {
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

function AndroidIcon({ className }: { className?: string }) {
  return (
    <svg className={className ?? "h-5 w-5"} viewBox="0 0 24 24" fill="#3DDC84">
      <path d="M17.523 15.341a1.045 1.045 0 0 1 0-2.09 1.045 1.045 0 0 1 0 2.09m-11.046 0a1.045 1.045 0 0 1 0-2.09 1.045 1.045 0 0 1 0 2.09m11.405-6.02 2.004-3.471a.417.417 0 0 0-.152-.567.417.417 0 0 0-.567.152l-2.03 3.515A12.24 12.24 0 0 0 12 7.984a12.24 12.24 0 0 0-5.137.966L4.833 5.435a.417.417 0 0 0-.567-.152.417.417 0 0 0-.152.567l2.004 3.471C2.6 11.316.607 14.964.607 19.095h22.786c0-4.131-1.993-7.779-5.511-9.774" />
    </svg>
  );
}

function LaptopSvg({ className }: { className?: string }) {
  return (
    <svg className={className ?? "h-16 w-16"} viewBox="0 0 80 56" fill="none">
      <rect x="12" y="2" width="56" height="36" rx="3" fill="#1a1a1a" stroke="#3a3a3a" strokeWidth="1.5" />
      <rect x="16" y="6" width="48" height="28" rx="1" fill="#0d0d0d" />
      <rect x="18" y="8" width="44" height="24" rx="1" fill="#111" />
      <circle cx="40" cy="4.5" r="1" fill="#333" />
      <path d="M6 40 L12 38 L68 38 L74 40 L74 44 C74 45.1 73.1 46 72 46 L8 46 C6.9 46 6 45.1 6 44 Z" fill="#1a1a1a" stroke="#3a3a3a" strokeWidth="1.5" />
      <rect x="30" y="41" width="20" height="3" rx="1" fill="#222" />
    </svg>
  );
}

function PhoneSvg({ className }: { className?: string }) {
  return (
    <svg className={className ?? "h-16 w-16"} viewBox="0 0 40 64" fill="none">
      <rect x="4" y="2" width="32" height="60" rx="5" fill="#1a1a1a" stroke="#3a3a3a" strokeWidth="1.5" />
      <rect x="7" y="8" width="26" height="44" rx="2" fill="#0d0d0d" />
      <rect x="8" y="9" width="24" height="42" rx="1.5" fill="#111" />
      <circle cx="20" cy="56" r="2" fill="#222" stroke="#333" strokeWidth="0.5" />
      <rect x="16" y="4" width="8" height="1.5" rx="0.75" fill="#333" />
    </svg>
  );
}


function SourceNode({ data }: NodeProps) {
  const isPhone = data.isPhone as boolean;
  return (
    <div className="rounded-2xl ring-1 ring-border bg-[#0a0a0a] p-4 min-w-[180px]">
      <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-[#444] !border-2 !border-[#666] !-right-1.5" />
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.06] shrink-0">
          {isPhone ? <PhoneSvg className="h-6 w-6 opacity-80" /> : <LaptopSvg className="h-6 w-6 opacity-80" />}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-foreground">{data.label as string}</p>
          <p className="text-[10px] text-muted uppercase tracking-wider font-semibold">Source</p>
        </div>
      </div>
    </div>
  );
}

function MixerNode({ data }: NodeProps) {
  const devices = data.devices as Device[];
  const expandedSlot = data.expandedSlot as string | null;
  const setExpandedSlot = data.setExpandedSlot as (id: string | null) => void;
  const toggleDevice = data.toggleDevice as (id: string, allowed: boolean) => void;
  const deleteDevice = data.deleteDevice as (id: string) => void;
  const changeType = data.changeType as (id: string, type: string) => void;
  const isWindows = data.isWindows as boolean;
  const isAndroid = data.isAndroid as boolean;

  return (
    <div className="rounded-2xl ring-1 ring-border bg-[#0a0a0a] overflow-hidden min-w-[220px]">
      <Handle type="target" position={Position.Left} className="!w-3 !h-3 !bg-[#444] !border-2 !border-[#666] !-left-1.5" />
      <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-[#444] !border-2 !border-[#666] !-right-1.5" />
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
        <span className="text-[9px] font-mono text-muted/50">{devices.length} CH</span>
      </div>

      <div className="p-3 flex flex-col gap-2">
        {devices.map((device, i) => {
          const isExpanded = expandedSlot === device.id;
          return (
            <div key={device.id}>
              <button
                onClick={() => setExpandedSlot(isExpanded ? null : device.id)}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 transition-all text-left ring-1 ${
                  device.isAllowed
                    ? "ring-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04] hover:ring-accent/20 active:bg-white/[0.04] active:ring-accent/20"
                    : "ring-white/[0.04] bg-white/[0.01] opacity-50 hover:opacity-70 active:opacity-70"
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

              {isExpanded && (
                <div className="mt-1.5 ml-8 mr-1 rounded-lg bg-white/[0.02] ring-1 ring-white/[0.06] p-3 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold text-muted uppercase tracking-wider">Status</span>
                    <button
                      onClick={() => toggleDevice(device.id, device.isAllowed)}
                      className={`rounded-full px-3 py-1 text-[10px] font-medium transition-colors ring-1 ${
                        device.isAllowed
                          ? "ring-green-500/30 bg-green-500/10 text-green-400 hover:bg-green-500/20 active:bg-green-500/20"
                          : "ring-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20 active:bg-red-500/20"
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
                              : "ring-border bg-transparent text-muted-foreground hover:ring-accent/20 active:ring-accent/20"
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
                      className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-red-400 hover:bg-red-500/10 active:text-red-400 active:bg-red-500/10 transition-colors press"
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

        {devices.length === 0 && (
          <div className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 ring-1 ring-dashed ring-white/[0.04]">
            <span className="text-[10px] font-mono text-muted/30 w-5 shrink-0 tabular-nums">01</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-white/[0.03]">
              <Headphones className="h-3.5 w-3.5 text-muted/30" />
            </div>
            <span className="text-xs text-muted/40">{isWindows || isAndroid ? "Play music to detect devices" : "Connect the Windows or Android app to add devices"}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function OutputNode({ data }: NodeProps) {
  const device = data.device as Device;
  return (
    <div className={`rounded-2xl ring-1 ring-border bg-[#0a0a0a] p-4 min-w-[180px] transition-opacity ${device.isAllowed ? "opacity-100" : "opacity-40"}`}>
      <Handle type="target" position={Position.Left} className="!w-3 !h-3 !bg-[#444] !border-2 !border-[#666] !-left-1.5" />
      <div className="flex items-center gap-3">
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${device.isAllowed ? "bg-white/[0.06]" : "bg-white/[0.02]"}`}>
          <DeviceIcon type={device.deviceType} className={`h-5 w-5 ${device.isAllowed ? "text-foreground/70" : "text-muted/40"}`} />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-foreground truncate">{device.name}</p>
          <p className="text-[10px] text-muted uppercase tracking-wider font-semibold">Output</p>
        </div>
      </div>
    </div>
  );
}

const nodeTypes = { source: SourceNode, mixer: MixerNode, output: OutputNode };

function DevicesSignalChain({
  clients,
  audioDevices,
  devicesLoading,
  isWindows,
  isAndroid,
  phoneName,
  pcName,
  activeDevice,
  alreadyAdded,
  adding,
  addActiveDevice,
  toggleDevice,
  deleteDevice,
  changeType,
}: {
  clients: ClientInfo[];
  audioDevices: Device[];
  devicesLoading: boolean;
  isWindows: boolean;
  isAndroid: boolean;
  phoneName: string;
  pcName: string;
  activeDevice: ActiveDevice | null;
  alreadyAdded: boolean;
  adding: boolean;
  addActiveDevice: () => void;
  toggleDevice: (id: string, allowed: boolean) => void;
  deleteDevice: (id: string) => void;
  changeType: (id: string, type: string) => void;
}) {
  const [expandedSlot, setExpandedSlot] = useState<string | null>(null);
  const computerName = pcName;

  const initialNodes = useMemo((): Node[] => {
    const mixerY = 0;
    const result: Node[] = [
      { id: "source", type: "source", position: { x: 0, y: mixerY + 20 }, data: { label: computerName, isPhone: false } },
      { id: "source-phone", type: "source", position: { x: 0, y: mixerY + 130 }, data: { label: phoneName, isPhone: true } },
      {
        id: "mixer", type: "mixer", position: { x: 250, y: mixerY },
        data: { devices: audioDevices, expandedSlot, setExpandedSlot, toggleDevice, deleteDevice, changeType, isWindows, isAndroid },
      },
    ];
    audioDevices.forEach((d, i) => {
      result.push({
        id: `out-${d.id}`, type: "output", position: { x: 620, y: 20 + i * 110 },
        data: { device: d },
      });
    });
    return result;
  }, [computerName, phoneName, audioDevices, expandedSlot, toggleDevice, deleteDevice, changeType, isWindows, isAndroid]);

  const initialEdges = useMemo((): Edge[] => {
    const result: Edge[] = [
      { id: "e-source-mixer", source: "source", target: "mixer", style: { stroke: "#666", strokeWidth: 2.5 }, type: "default" },
      { id: "e-phone-mixer", source: "source-phone", target: "mixer", style: { stroke: "#666", strokeWidth: 2.5 }, type: "default" },
    ];
    audioDevices.forEach((d) => {
      result.push({
        id: `e-mixer-${d.id}`, source: "mixer", target: `out-${d.id}`,
        style: { stroke: d.isAllowed ? "#4a7" : "#533", strokeWidth: 2.5 },
        type: "default",
      });
    });
    return result;
  }, [audioDevices]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => { setNodes(initialNodes); }, [initialNodes, setNodes]);
  useEffect(() => { setEdges(initialEdges); }, [initialEdges, setEdges]);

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
      {(isWindows || isAndroid) && activeDevice && !alreadyAdded && (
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
              className="flex items-center gap-1.5 rounded-lg bg-accent/10 ring-1 ring-accent/30 px-3 py-2 text-[12px] font-medium text-accent transition-colors hover:bg-accent/20 active:bg-accent/20 disabled:opacity-50 press"
            >
              <Plus className="h-3.5 w-3.5" />
              {adding ? "Adding…" : "Add Device"}
            </button>
          </div>
        </div>
      )}

      {(isWindows || isAndroid) && activeDevice && alreadyAdded && (
        <div className="mb-6 rounded-xl ring-1 ring-green-500/20 bg-green-500/5 p-3 max-w-2xl">
          <div className="flex items-center gap-2 text-[12px] text-green-400">
            <Check className="h-3.5 w-3.5" />
            <span className="font-medium">{activeDevice.name}</span>
            <span className="text-green-400/60">— already added</span>
          </div>
        </div>
      )}

      <div className="w-full rounded-2xl overflow-hidden bg-[#060606]" style={{ height: "calc(100vh - 220px)", minHeight: 400 }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          defaultViewport={{ x: 40, y: 40, zoom: 1 }}
          proOptions={{ hideAttribution: true }}
          panOnDrag
          zoomOnScroll={false}
          zoomOnPinch={false}
          zoomOnDoubleClick={false}
          nodesDraggable
          nodesConnectable={false}
          elementsSelectable={false}
          className="signal-chain-flow"
        >
          <Background color="#1a1a1a" gap={20} />
        </ReactFlow>
      </div>

      <p className="text-[10px] text-muted/40 mt-2 ml-1">Drag components to rearrange — wires follow automatically</p>

      <div className="mt-6 max-w-2xl rounded-xl ring-1 ring-border/50 bg-surface/50 p-4">
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          <span className="font-semibold text-muted">Signal chain:</span>{" "}
          Your device sends audio through the mixer to your output devices. Devices are automatically detected from the Windows and Android apps. Click a channel slot to change its type, toggle tracking, or remove it.
        </p>
      </div>
    </div>
  );
}

export default function ConnectionsPage() {
  const [tab, setTab] = useState<"clients" | "devices">("clients");

  // Clients tab state
  const [desktop, setDesktop] = useState<WindowsInfo | null>(null);
  const [clients, setClients] = useState<ClientInfo[]>([]);

  // Devices tab state
  const [devices, setDevices] = useState<Device[]>([]);
  const [devicesLoading, setDevicesLoading] = useState(true);
  const [isWindows, setIsWindows] = useState(false);
  const [activeDevice, setActiveDevice] = useState<ActiveDevice | null>(null);
  const [checking, setChecking] = useState(false);
  const [adding, setAdding] = useState(false);

  const [isAndroid, setIsAndroid] = useState(false);
  const [phoneName, setPhoneName] = useState("Android");
  const [pcName, setPcName] = useState("PC");

  useEffect(() => {
    const connector = (window as any).deviceConnector;
    setIsWindows(!!connector);
    if (connector?.getHostname) {
      connector.getHostname().then((h: string) => { if (h) setPcName(h); }).catch(() => {});
    }
    const android = /qr8ed\/android/i.test(navigator.userAgent);
    setIsAndroid(android);
    if (android && (window as any).QR8EDNative?.getDeviceName) {
      try {
        const name = (window as any).QR8EDNative.getDeviceName();
        if (name) setPhoneName(name);
      } catch {}
    }
  }, []);

  // Fetch clients/connections
  useEffect(() => {
    fetch("/api/connections")
      .then((r) => r.json())
      .then((d) => {
        setDesktop(d.desktop ?? { installed: false });
        const cls = d.clients ?? [];
        setClients(cls);
        const storedDevice = cls.find((c: ClientInfo) => c.device)?.device;
        if (storedDevice) setPcName((prev) => prev === "PC" ? storedDevice : prev);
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
      // Desktop connector (Electron)
      const connector = (window as unknown as { deviceConnector?: { getActiveAudioDevice: () => Promise<ActiveDevice | null> } }).deviceConnector;
      if (connector?.getActiveAudioDevice) {
        const device = await connector.getActiveAudioDevice();
        setActiveDevice(device);
      }
      // Android native bridge
      else if ((window as unknown as { QR8EDNative?: { getActiveAudioDevice: () => string } }).QR8EDNative?.getActiveAudioDevice) {
        const json = (window as unknown as { QR8EDNative: { getActiveAudioDevice: () => string } }).QR8EDNative.getActiveAudioDevice();
        if (json && json !== "{}") {
          const device = JSON.parse(json) as ActiveDevice;
          setActiveDevice(device);
        }
      }
    } catch { /* ignore */ }
    setChecking(false);
  }, []);

  useEffect(() => {
    if (isWindows || isAndroid) checkActiveDevice();
  }, [isWindows, isAndroid, checkActiveDevice]);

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
          {tab === "devices" && (isWindows || isAndroid) && (
            <button
              onClick={checkActiveDevice}
              disabled={checking}
              className="flex items-center gap-2 rounded-lg ring-1 ring-border/50 px-3 py-2 text-[12px] font-medium text-muted-foreground transition-colors hover:text-accent hover:ring-accent/30 active:text-accent active:ring-accent/30 disabled:opacity-50 press"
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
                : "text-muted-foreground hover:text-foreground active:text-foreground"
            }`}
          >
            Clients
          </button>
          <button
            onClick={() => setTab("devices")}
            className={`rounded-lg px-4 py-2 text-[13px] font-medium transition-all ${
              tab === "devices"
                ? "bg-accent/10 text-accent ring-1 ring-accent/20"
                : "text-muted-foreground hover:text-foreground active:text-foreground"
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
                    <div key={c.clientId} className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20 active:ring-accent/20">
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
                  <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20 active:ring-accent/20">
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
                  <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20 active:ring-accent/20">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#0078D420" }}>
                          <WindowsIcon />
                        </div>
                        <div>
                          <p className="text-sm font-medium">qr8ed for Windows</p>
                          <p className="text-[11px] text-muted-foreground">Full experience with activity tracking</p>
                        </div>
                      </div>
                      <a
                        href="/download"
                        className="rounded-full ring-1 ring-accent/30 px-3 py-1 text-[11px] font-medium text-accent transition-colors hover:bg-accent/10 active:bg-accent/10 press"
                      >
                        Download
                      </a>
                    </div>
                  </div>
                )}

                {/* Web client */}
                <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20 active:ring-accent/20">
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

                {/* Android client */}
                <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20 active:ring-accent/20">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#3DDC8420" }}>
                        <AndroidIcon />
                      </div>
                      <div>
                        <p className="text-sm font-medium">qr8ed for Android</p>
                        <p className="text-[11px] text-muted-foreground">Mobile app with background audio</p>
                      </div>
                    </div>
                    <a
                      href="/download"
                      className="rounded-full ring-1 ring-accent/30 px-3 py-1 text-[11px] font-medium text-accent transition-colors hover:bg-accent/10 active:bg-accent/10 press"
                    >
                      Download
                    </a>
                  </div>
                </div>

              </div>
            </div>

            {/* Services */}
            <div>
              <p className="text-[10px] font-semibold text-muted uppercase tracking-wider mb-3">Services</p>
              <div className="flex flex-col gap-3">
                {/* Spotify */}
                <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20 active:ring-accent/20">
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

                {/* YouTube Music */}
                <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20 active:ring-accent/20">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#FF000020" }}>
                        <img src="/icons/youtubemusic.svg" alt="YouTube Music" className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">YouTube Music</p>
                        <p className="text-[11px] text-muted-foreground">Playlist import via Google account</p>
                      </div>
                    </div>
                    <span className="rounded-full ring-1 ring-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-medium text-green-400">
                      Connected
                    </span>
                  </div>
                </div>

                {/* Genius */}
                <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20 active:ring-accent/20">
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
                <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20 active:ring-accent/20">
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
                <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20 active:ring-accent/20">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#A238FF20" }}>
                        <img src="/icons/deezer.svg" alt="Deezer" className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">Deezer</p>
                        <p className="text-[11px] text-muted-foreground">Track snippets, links &amp; metadata</p>
                      </div>
                    </div>
                    <span className="rounded-full ring-1 ring-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-medium text-green-400">
                      Built-in
                    </span>
                  </div>
                </div>

                {/* LRCLIB */}
                <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20 active:ring-accent/20">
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
                <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20 active:ring-accent/20">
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
            audioDevices={audioDevices}
            devicesLoading={devicesLoading}
            isWindows={isWindows}
            isAndroid={isAndroid}
            phoneName={phoneName}
            pcName={pcName}
            activeDevice={activeDevice}
            alreadyAdded={alreadyAdded}
            adding={adding}
            addActiveDevice={addActiveDevice}
            toggleDevice={toggleDevice}
            deleteDevice={deleteDevice}
            changeType={changeType}
          />
        )}
      </div>
    </AppShell>
  );
}
