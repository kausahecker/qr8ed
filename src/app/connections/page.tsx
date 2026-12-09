"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { RefreshCw, Headphones, Speaker, Car, Radio, Smartphone, Monitor, Trash2, Check, Plus, Globe } from "lucide-react";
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


type NodePos = { x: number; y: number };

function useDrag(
  initialPos: NodePos,
  containerRef: React.RefObject<HTMLDivElement | null>,
  onMove: () => void,
) {
  const [pos, setPos] = useState(initialPos);
  const dragging = useRef(false);
  const offset = useRef({ x: 0, y: 0 });

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button, input, select")) return;
    dragging.current = true;
    offset.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    e.preventDefault();
  }, [pos]);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragging.current) return;
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const nx = Math.max(0, Math.min(e.clientX - offset.current.x, rect.width - 60));
    const ny = Math.max(0, Math.min(e.clientY - offset.current.y, rect.height - 40));
    setPos({ x: nx, y: ny });
    onMove();
  }, [containerRef, onMove]);

  const onPointerUp = useCallback(() => {
    dragging.current = false;
  }, []);

  return { pos, setPos, onPointerDown, onPointerMove, onPointerUp, isDragging: dragging };
}

function WirePath({ from, to, color = "#555" }: { from: { x: number; y: number }; to: { x: number; y: number }; color?: string }) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const sag = Math.min(dist * 0.15, 40);
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2 + sag;
  const d = `M${from.x},${from.y} Q${mx},${my} ${to.x},${to.y}`;
  return (
    <>
      <path d={d} stroke="#222" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d={d} stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <circle cx={from.x} cy={from.y} r="4" fill="#333" stroke={color} strokeWidth="1.5" />
      <circle cx={to.x} cy={to.y} r="4" fill="#333" stroke={color} strokeWidth="1.5" />
    </>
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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [wires, setWires] = useState<{ from: { x: number; y: number }; to: { x: number; y: number }; color: string }[]>([]);

  const computerName = clients[0]?.device || "MSI";

  const sourceRef = useRef<HTMLDivElement | null>(null);
  const mixerRef = useRef<HTMLDivElement | null>(null);
  const outputRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const redrawRef = useRef(() => {});
  const triggerRedraw = useCallback(() => { redrawRef.current(); }, []);

  const sourceDrag = useDrag({ x: 40, y: 100 }, containerRef, triggerRedraw);
  const mixerDrag = useDrag({ x: 280, y: 40 }, containerRef, triggerRedraw);
  const [outputPositions, setOutputPositions] = useState<Record<string, NodePos>>({});

  useEffect(() => {
    const base = { x: 560, y: 60 };
    const newPositions: Record<string, NodePos> = {};
    audioDevices.forEach((d, i) => {
      if (!outputPositions[d.id]) {
        newPositions[d.id] = { x: base.x, y: base.y + i * 80 };
      }
    });
    if (Object.keys(newPositions).length > 0) {
      setOutputPositions((prev) => ({ ...prev, ...newPositions }));
    }
  }, [audioDevices]);

  const getConnectorPoint = (
    el: HTMLDivElement | null,
    container: HTMLDivElement | null,
    side: "right" | "left",
  ) => {
    if (!el || !container) return null;
    const cr = container.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    return {
      x: side === "right" ? er.right - cr.left : er.left - cr.left,
      y: er.top - cr.top + er.height / 2,
    };
  };

  const computeWires = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const result: { from: { x: number; y: number }; to: { x: number; y: number }; color: string }[] = [];
    const sourcePoint = getConnectorPoint(sourceRef.current, container, "right");
    const mixerPoint = getConnectorPoint(mixerRef.current, container, "left");
    if (sourcePoint && mixerPoint) {
      result.push({ from: sourcePoint, to: mixerPoint, color: "#666" });
    }
    audioDevices.forEach((device) => {
      const outEl = outputRefs.current.get(device.id);
      const mixerRight = getConnectorPoint(mixerRef.current, container, "right");
      const outLeft = getConnectorPoint(outEl ?? null, container, "left");
      if (mixerRight && outLeft) {
        result.push({
          from: mixerRight,
          to: outLeft,
          color: device.isAllowed ? "#4a7" : "#533",
        });
      }
    });
    setWires(result);
  }, [audioDevices]);

  const redrawWires = useCallback(() => {
    requestAnimationFrame(computeWires);
  }, [computeWires]);

  useEffect(() => {
    redrawRef.current = redrawWires;
  }, [redrawWires]);

  useEffect(() => {
    redrawWires();
    const t = setTimeout(redrawWires, 100);
    return () => clearTimeout(t);
  }, [audioDevices, expandedSlot, redrawWires]);

  useEffect(() => {
    const ro = new ResizeObserver(() => redrawWires());
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [redrawWires]);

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

      <div
        ref={containerRef}
        className="relative w-full overflow-hidden rounded-2xl bg-[#060606]"
        style={{ height: Math.max(400, 120 + audioDevices.length * 80) }}
      >
        {/* Wire SVG overlay */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ zIndex: 0 }}
        >
          {wires.map((w, i) => (
            <WirePath key={i} from={w.from} to={w.to} color={w.color} />
          ))}
        </svg>

        {/* SOURCE — Laptop (draggable) */}
        <div
          ref={sourceRef}
          className="absolute select-none touch-none"
          style={{ left: sourceDrag.pos.x, top: sourceDrag.pos.y, zIndex: 2, cursor: "grab" }}
          onPointerDown={sourceDrag.onPointerDown}
          onPointerMove={sourceDrag.onPointerMove}
          onPointerUp={sourceDrag.onPointerUp}
        >
          <div className="p-4 flex flex-col items-center gap-2 w-36">
            <LaptopSvg className="h-14 w-14 opacity-80" />
            <p className="text-xs font-semibold text-foreground truncate max-w-full">{computerName}</p>
            <p className="text-[10px] text-muted uppercase tracking-wider font-semibold">Source</p>
          </div>
        </div>

        {/* MIXER (draggable) */}
        <div
          ref={mixerRef}
          className="absolute select-none touch-none"
          style={{ left: mixerDrag.pos.x, top: mixerDrag.pos.y, zIndex: 2, cursor: "grab" }}
          onPointerDown={mixerDrag.onPointerDown}
          onPointerMove={mixerDrag.onPointerMove}
          onPointerUp={mixerDrag.onPointerUp}
        >
          <div className="rounded-2xl ring-1 ring-border bg-[#0a0a0a] overflow-hidden min-w-[220px]">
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

            <div className="p-3 flex flex-col gap-2">
              {audioDevices.map((device, i) => {
                const isExpanded = expandedSlot === device.id;
                return (
                  <div key={device.id}>
                    <button
                      onClick={() => { setExpandedSlot(isExpanded ? null : device.id); setTimeout(redrawWires, 10); }}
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

              {audioDevices.length === 0 && (
                <div className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 ring-1 ring-dashed ring-white/[0.04]">
                  <span className="text-[10px] font-mono text-muted/30 w-5 shrink-0 tabular-nums">01</span>
                  <div className="flex h-7 w-7 items-center justify-center rounded-md bg-white/[0.03]">
                    <Headphones className="h-3.5 w-3.5 text-muted/30" />
                  </div>
                  <span className="text-xs text-muted/40">{isDesktop ? "Play music to detect devices" : "Connect the desktop app to add devices"}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* OUTPUT DEVICES (each draggable) */}
        {audioDevices.map((device, i) => {
          const pos = outputPositions[device.id] ?? { x: 560, y: 60 + i * 80 };
          return (
            <DraggableOutput
              key={device.id}
              device={device}
              initialPos={pos}
              containerRef={containerRef}
              redrawWires={redrawWires}
              outputRefs={outputRefs}
            />
          );
        })}
        {/* No outputs placeholder removed — empty state handled in mixer */}
      </div>

      <p className="text-[10px] text-muted/40 mt-2 ml-1">Drag components to rearrange — wires follow automatically</p>

      <div className="mt-6 max-w-2xl rounded-xl ring-1 ring-border/50 bg-surface/50 p-4">
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          <span className="font-semibold text-muted">Signal chain:</span>{" "}
          Your computer sends audio through the mixer to your output devices. Devices are automatically detected from the desktop app. Click a channel slot to change its type, toggle tracking, or remove it.
        </p>
      </div>
    </div>
  );
}

function DraggableOutput({
  device,
  initialPos,
  containerRef,
  redrawWires,
  outputRefs,
}: {
  device: Device;
  initialPos: NodePos;
  containerRef: React.RefObject<HTMLDivElement | null>;
  redrawWires: () => void;
  outputRefs: React.MutableRefObject<Map<string, HTMLDivElement>>;
}) {
  const drag = useDrag(initialPos, containerRef, redrawWires);
  const elRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (elRef.current) {
      outputRefs.current.set(device.id, elRef.current);
    }
    return () => { outputRefs.current.delete(device.id); };
  }, [device.id, outputRefs]);

  useEffect(() => {
    redrawWires();
  });

  return (
    <div
      ref={elRef}
      className={`absolute select-none touch-none transition-opacity ${device.isAllowed ? "opacity-100" : "opacity-40"}`}
      style={{ left: drag.pos.x, top: drag.pos.y, zIndex: 2, cursor: "grab" }}
      onPointerDown={drag.onPointerDown}
      onPointerMove={drag.onPointerMove}
      onPointerUp={drag.onPointerUp}
    >
      <div className="flex flex-col items-start gap-1.5">
        <div className="rounded-xl ring-1 ring-white/[0.08] bg-[#0e0e0e] flex items-center gap-3 px-4 py-3 min-w-[220px]">
          <div className={`flex h-9 w-9 items-center justify-center rounded-lg shrink-0 ${device.isAllowed ? "bg-accent/10 text-accent" : "bg-white/5 text-muted"}`}>
            <DeviceIcon type={device.deviceType} className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium truncate">{device.name}</p>
            <p className="text-[10px] text-muted-foreground capitalize">{device.deviceType}</p>
          </div>
          <div className={`w-2 h-2 rounded-full shrink-0 ${device.isAllowed ? "bg-green-500 shadow-[0_0_6px_rgba(34,197,94,0.4)]" : "bg-red-500/60"}`} />
        </div>
        <p className="text-[10px] text-muted uppercase tracking-wider font-semibold ml-1">Output</p>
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
