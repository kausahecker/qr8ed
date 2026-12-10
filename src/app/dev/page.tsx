"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import AppShell from "@/components/app-shell";
import { Shield, Flag, CheckCircle, XCircle, Clock, ChevronDown, Loader2, Trash2, MessageSquare, ExternalLink, Filter, Wrench, Terminal, GitBranch } from "lucide-react";

const ADMIN_EMAIL = "kaushikpr23@gmail.com";

type Tool = {
  name: string;
  cli: string;
  description: string;
  dashboard: string | null;
  category: "hosting" | "devtool" | "service" | "ai";
};

const TOOLS: Tool[] = [
  { name: "Vercel", cli: "npx vercel", description: "Primary hosting & deployments", dashboard: "https://vercel.com/dashboard", category: "hosting" },
  { name: "Fly.io", cli: "fly", description: "Fallback hosting (Docker)", dashboard: "https://fly.io/dashboard", category: "hosting" },
  { name: "Netlify", cli: "npx netlify", description: "Alt hosting (not compatible w/ Next 16)", dashboard: "https://app.netlify.com", category: "hosting" },
  { name: "GitHub", cli: "gh", description: "Source control & repository", dashboard: "https://github.com/kausahecker/qr8ed", category: "service" },
  { name: "Git", cli: "git", description: "Version control", dashboard: null, category: "devtool" },
  { name: "npm", cli: "npm", description: "Package manager", dashboard: "https://www.npmjs.com", category: "devtool" },
  { name: "Next.js", cli: "npx next", description: "React framework (v16.5 + Turbopack)", dashboard: null, category: "devtool" },
  { name: "Prisma", cli: "npx prisma", description: "ORM & database migrations", dashboard: null, category: "devtool" },
  { name: "Supabase", cli: "npx supabase", description: "PostgreSQL database", dashboard: "https://supabase.com/dashboard", category: "service" },
  { name: "Google Cloud", cli: "gcloud", description: "OAuth, YouTube API keys", dashboard: "https://console.cloud.google.com", category: "service" },
  { name: "Claude Code", cli: "claude", description: "AI coding assistant", dashboard: null, category: "ai" },
];

const CATEGORY_LABELS: Record<string, string> = {
  hosting: "Hosting & Deployment",
  service: "Services & APIs",
  devtool: "Dev Tools",
  ai: "AI",
};

const CATEGORY_ORDER = ["hosting", "service", "devtool", "ai"];

function Toolbox() {
  return (
    <div className="mt-12 pt-8 border-t border-border/40">
      <div className="flex items-center gap-3 mb-6">
        <div className="h-10 w-10 rounded-xl bg-accent/10 flex items-center justify-center ring-1 ring-accent/20">
          <Wrench className="h-5 w-5 text-accent" />
        </div>
        <div>
          <h2 className="text-xl font-bold tracking-tight">Toolbox</h2>
          <p className="text-xs text-muted">CLI tools &amp; dashboards used to build this project</p>
        </div>
      </div>

      <div className="space-y-6">
        {CATEGORY_ORDER.map((cat) => {
          const items = TOOLS.filter((t) => t.category === cat);
          if (items.length === 0) return null;
          return (
            <div key={cat}>
              <h3 className="text-[10px] font-semibold uppercase tracking-widest text-muted mb-2 flex items-center gap-2">
                <span className="h-1 w-1 rounded-full bg-accent" />
                {CATEGORY_LABELS[cat]}
              </h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {items.map((tool) => (
                  <div
                    key={tool.name}
                    className="flex items-center gap-3 rounded-xl bg-surface ring-1 ring-border p-3 hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="h-9 w-9 rounded-lg bg-background flex items-center justify-center ring-1 ring-border shrink-0">
                      <Terminal className="h-4 w-4 text-muted" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium truncate">{tool.name}</p>
                        <code className="text-[10px] text-muted bg-background px-1.5 py-0.5 rounded font-mono ring-1 ring-border shrink-0">
                          {tool.cli}
                        </code>
                      </div>
                      <p className="text-[11px] text-muted truncate">{tool.description}</p>
                    </div>
                    {tool.dashboard && (
                      <a
                        href={tool.dashboard}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 rounded-lg p-1.5 text-muted hover:text-accent hover:bg-accent/10 transition-colors"
                        title="Open dashboard"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PipelineGraph() {
  const W = 960;
  const H = 640;

  const nodes: { id: string; x: number; y: number; w: number; h: number; label: string; sub: string; color: string; dash?: boolean }[] = [
    { id: "claude", x: 80, y: 40, w: 160, h: 56, label: "Claude Code", sub: "claude", color: "#6366f1" },
    { id: "nextjs", x: 60, y: 160, w: 150, h: 50, label: "Next.js", sub: "npx next", color: "#38bdf8" },
    { id: "npm", x: 230, y: 160, w: 130, h: 50, label: "npm", sub: "npm", color: "#38bdf8" },
    { id: "prisma", x: 380, y: 160, w: 150, h: 50, label: "Prisma", sub: "npx prisma", color: "#38bdf8" },
    { id: "git", x: 550, y: 160, w: 130, h: 50, label: "Git", sub: "git", color: "#38bdf8" },
    { id: "github", x: 550, y: 290, w: 170, h: 56, label: "GitHub", sub: "kausahecker/qr8ed", color: "#a78bfa" },
    { id: "flyio", x: 300, y: 410, w: 170, h: 56, label: "Fly.io", sub: "qr8ed.fly.dev", color: "#2dd4bf" },
    { id: "vercel", x: 60, y: 410, w: 170, h: 56, label: "Vercel", sub: "qr8ed.vercel.app", color: "#f59e0b" },
    { id: "netlify", x: 540, y: 410, w: 170, h: 56, label: "Netlify", sub: "inactive", color: "#666", dash: true },
    { id: "gcp", x: 60, y: 540, w: 200, h: 56, label: "Google Cloud", sub: "OAuth + YouTube API", color: "#f43f5e" },
    { id: "supabase", x: 340, y: 540, w: 200, h: 56, label: "Supabase", sub: "PostgreSQL + all data", color: "#22c55e" },
    { id: "desktop", x: 740, y: 410, w: 160, h: 56, label: "Desktop App", sub: "Electron → fly.dev", color: "#666", dash: true },
  ];

  const edges: { from: string; to: string; label: string; color: string; dash?: boolean; fromSide?: string; toSide?: string }[] = [
    { from: "claude", to: "nextjs", label: "dev / build", color: "#6366f1" },
    { from: "claude", to: "npm", label: "install", color: "#6366f1", dash: true },
    { from: "claude", to: "prisma", label: "migrate", color: "#6366f1", dash: true },
    { from: "claude", to: "git", label: "commit & push", color: "#6366f1" },
    { from: "git", to: "github", label: "git push", color: "#a78bfa" },
    { from: "github", to: "flyio", label: "Actions auto-deploy", color: "#2dd4bf" },
    { from: "github", to: "netlify", label: "", color: "#666", dash: true },
    { from: "claude", to: "vercel", label: "npx vercel --prod", color: "#f59e0b", dash: true, fromSide: "left" },
    { from: "prisma", to: "supabase", label: "migrations", color: "#22c55e", dash: true },
    { from: "vercel", to: "gcp", label: "auth", color: "#f43f5e" },
    { from: "vercel", to: "supabase", label: "data", color: "#22c55e" },
    { from: "flyio", to: "gcp", label: "auth", color: "#f43f5e" },
    { from: "flyio", to: "supabase", label: "data", color: "#22c55e" },
    { from: "desktop", to: "flyio", label: "loads", color: "#666", dash: true },
    { from: "github", to: "desktop", label: "builds", color: "#666", dash: true },
  ];

  const getNode = (id: string) => nodes.find((n) => n.id === id)!;
  const cx = (n: typeof nodes[0]) => n.x + n.w / 2;
  const cy = (n: typeof nodes[0]) => n.y + n.h / 2;
  const bot = (n: typeof nodes[0]) => n.y + n.h;
  const top_ = (n: typeof nodes[0]) => n.y;

  return (
    <div className="mt-10 pt-8 border-t border-border/40">
      <div className="flex items-center gap-3 mb-6">
        <div className="h-10 w-10 rounded-xl bg-accent/10 flex items-center justify-center ring-1 ring-accent/20">
          <GitBranch className="h-5 w-5 text-accent" />
        </div>
        <div>
          <h2 className="text-xl font-bold tracking-tight">Pipeline Graph</h2>
          <p className="text-xs text-muted">How code flows from Claude Code to production</p>
        </div>
      </div>

      <div className="rounded-2xl bg-surface ring-1 ring-border p-4 overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto min-w-[600px]" role="img" aria-label="Dev pipeline graph showing data flow from Claude Code through dev tools, GitHub, hosting platforms, and backend services.">
          <defs>
            {["#6366f1", "#38bdf8", "#a78bfa", "#2dd4bf", "#f59e0b", "#f43f5e", "#22c55e", "#666"].map((c) => (
              <marker key={c} id={`arr-${c.slice(1)}`} viewBox="0 0 10 7" refX="10" refY="3.5" markerWidth="7" markerHeight="5" orient="auto-start-reverse">
                <polygon points="0 0, 10 3.5, 0 7" fill={c} />
              </marker>
            ))}
          </defs>

          {/* Layer labels */}
          {[
            { y: 28, label: "AI", color: "#6366f1" },
            { y: 148, label: "DEV TOOLS", color: "#38bdf8" },
            { y: 278, label: "SOURCE", color: "#a78bfa" },
            { y: 398, label: "HOSTING", color: "#f59e0b" },
            { y: 528, label: "SERVICES", color: "#22c55e" },
          ].map((l) => (
            <g key={l.label}>
              <text x={W - 16} y={l.y} fontSize="9" fill={l.color} fontWeight="700" letterSpacing="1.5" textAnchor="end" opacity="0.5">{l.label}</text>
              <line x1="16" y1={l.y + 8} x2={W - 16} y2={l.y + 8} stroke="#1a1a2e" strokeWidth="1" />
            </g>
          ))}

          {/* Edges */}
          {edges.map((e, i) => {
            const from = getNode(e.from);
            const to = getNode(e.to);
            let x1: number, y1: number, x2: number, y2: number;

            if (e.fromSide === "left") {
              x1 = from.x;
              y1 = cy(from);
              x2 = cx(to);
              y2 = top_(to);
            } else if (bot(from) < top_(to) - 20) {
              x1 = cx(from);
              y1 = bot(from);
              x2 = cx(to);
              y2 = top_(to);
            } else {
              x1 = cx(from);
              y1 = bot(from);
              x2 = cx(to);
              y2 = top_(to);
            }

            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;

            return (
              <g key={i}>
                <line
                  x1={x1} y1={y1} x2={x2} y2={y2}
                  stroke={e.color}
                  strokeWidth="1.2"
                  strokeDasharray={e.dash ? "5 3" : undefined}
                  markerEnd={`url(#arr-${e.color.slice(1)})`}
                  opacity="0.7"
                />
                {e.label && (
                  <text x={mx} y={my - 4} fontSize="8" fill={e.color} textAnchor="middle" opacity="0.8">{e.label}</text>
                )}
              </g>
            );
          })}

          {/* Nodes */}
          {nodes.map((n) => (
            <g key={n.id}>
              <rect
                x={n.x} y={n.y} width={n.w} height={n.h}
                rx={10}
                fill="#0f0f18"
                stroke={n.color}
                strokeWidth="1.5"
                strokeDasharray={n.dash ? "5 3" : undefined}
              />
              <text x={n.x + 12} y={n.y + 22} fontSize="13" fill={n.color} fontWeight="600">{n.label}</text>
              <text x={n.x + 12} y={n.y + 38} fontSize="9" fill="#666" fontFamily="monospace">{n.sub}</text>
            </g>
          ))}
        </svg>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-3 px-1">
        {[
          { color: "#6366f1", label: "Claude uses" },
          { color: "#a78bfa", label: "Git → GitHub" },
          { color: "#2dd4bf", label: "Auto deploy" },
          { color: "#f59e0b", label: "Manual deploy", dash: true },
          { color: "#22c55e", label: "Data" },
          { color: "#f43f5e", label: "Auth" },
        ].map((l) => (
          <div key={l.label} className="flex items-center gap-1.5">
            <svg width="20" height="8"><line x1="0" y1="4" x2="20" y2="4" stroke={l.color} strokeWidth="1.5" strokeDasharray={l.dash ? "4 2" : undefined} /></svg>
            <span className="text-[10px] text-muted">{l.label}</span>
          </div>
        ))}
        <div className="flex items-center gap-1.5">
          <svg width="20" height="12"><rect x="1" y="1" width="18" height="10" rx="3" fill="none" stroke="#666" strokeWidth="1" strokeDasharray="3 2" /></svg>
          <span className="text-[10px] text-muted">Inactive / optional</span>
        </div>
      </div>
    </div>
  );
}

type Report = {
  id: string;
  entityType: string;
  entityId: string;
  field: string | null;
  reason: string;
  description: string | null;
  status: string;
  adminNote: string | null;
  createdAt: string;
  user: { id: string; name: string | null; email: string; image: string | null };
  entity: { name: string; slug: string; image?: string | null } | null;
};

const REASON_LABELS: Record<string, string> = {
  wrong_data: "Wrong data",
  wrong_match: "Wrong match",
  missing_data: "Missing data",
  duplicate: "Duplicate",
  other: "Other",
};

const STATUS_COLORS: Record<string, string> = {
  open: "bg-amber-500/10 text-amber-400 ring-amber-500/20",
  resolved: "bg-green-500/10 text-green-400 ring-green-500/20",
  dismissed: "bg-zinc-500/10 text-zinc-400 ring-zinc-500/20",
};

const STATUS_ICONS: Record<string, typeof Clock> = {
  open: Clock,
  resolved: CheckCircle,
  dismissed: XCircle,
};

export default function DevPage() {
  const { data: session, status: sessionStatus } = useSession();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [filterStatus, setFilterStatus] = useState("open");
  const [filterType, setFilterType] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [updating, setUpdating] = useState<Set<string>>(new Set());

  const isAdmin = session?.user?.email === ADMIN_EMAIL;

  const fetchReports = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ status: filterStatus, page: String(page) });
      if (filterType) params.set("entityType", filterType);
      const res = await fetch(`/api/reports?${params}`);
      if (res.ok) {
        const data = await res.json();
        setReports(data.reports);
        setTotal(data.total);
        setPages(data.pages);
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    if (isAdmin) fetchReports();
  }, [isAdmin, filterStatus, filterType, page]);

  const updateReport = async (id: string, updates: { status?: string; adminNote?: string }) => {
    setUpdating((prev) => new Set(prev).add(id));
    try {
      const res = await fetch(`/api/reports/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        const data = await res.json();
        setReports((prev) => prev.map((r) => r.id === id ? { ...r, ...data.report } : r));
      }
    } catch {}
    setUpdating((prev) => { const next = new Set(prev); next.delete(id); return next; });
  };

  const deleteReport = async (id: string) => {
    setUpdating((prev) => new Set(prev).add(id));
    try {
      const res = await fetch(`/api/reports/${id}`, { method: "DELETE" });
      if (res.ok) {
        setReports((prev) => prev.filter((r) => r.id !== id));
        setTotal((t) => t - 1);
      }
    } catch {}
    setUpdating((prev) => { const next = new Set(prev); next.delete(id); return next; });
  };

  if (sessionStatus === "loading") return (
    <AppShell>
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-accent" />
      </div>
    </AppShell>
  );

  if (!isAdmin) return (
    <AppShell>
      <div className="flex flex-col items-center justify-center py-20 text-muted">
        <Shield className="h-16 w-16 mb-4 opacity-30" />
        <p className="text-lg font-medium text-foreground">Access Denied</p>
        <p className="text-sm mt-1">This page is restricted to administrators.</p>
        <Link href="/" className="mt-4 text-sm text-accent hover:underline">Go home</Link>
      </div>
    </AppShell>
  );

  return (
    <AppShell>
      <div className="p-5 sm:p-8 max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-8">
          <div className="h-10 w-10 rounded-xl bg-red-500/10 flex items-center justify-center ring-1 ring-red-500/20">
            <Shield className="h-5 w-5 text-red-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Dev Panel</h1>
            <p className="text-xs text-muted">Reports &amp; Data Management</p>
          </div>
          <div className="ml-auto text-right">
            <p className="text-sm font-medium tabular-nums">{total}</p>
            <p className="text-[11px] text-muted">total reports</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          <Filter className="h-3.5 w-3.5 text-muted" />
          {["open", "resolved", "dismissed", "all"].map((s) => (
            <button
              key={s}
              onClick={() => { setFilterStatus(s); setPage(1); }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                filterStatus === s ? "bg-accent text-white" : "ring-1 ring-border text-muted hover:text-foreground hover:bg-white/[0.04]"
              }`}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
          <div className="h-4 w-px bg-border mx-1" />
          {["", "track", "artist", "album"].map((t) => (
            <button
              key={t}
              onClick={() => { setFilterType(t); setPage(1); }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                filterType === t ? "bg-accent text-white" : "ring-1 ring-border text-muted hover:text-foreground hover:bg-white/[0.04]"
              }`}
            >
              {t || "All types"}
            </button>
          ))}
        </div>

        {/* Reports list */}
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
          </div>
        ) : reports.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-muted">
            <Flag className="h-12 w-12 mb-3 opacity-30" />
            <p className="text-sm font-medium">No reports</p>
            <p className="text-xs mt-1">Nothing to review here.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {reports.map((r) => {
              const StatusIcon = STATUS_ICONS[r.status] ?? Clock;
              const isExpanded = expandedId === r.id;
              const isUpdating = updating.has(r.id);
              return (
                <div key={r.id} className="rounded-xl bg-surface ring-1 ring-border overflow-hidden">
                  {/* Summary row */}
                  <button
                    onClick={() => setExpandedId(isExpanded ? null : r.id)}
                    className="w-full flex items-center gap-3 p-4 text-left hover:bg-white/[0.02] transition-colors"
                  >
                    <span className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-bold uppercase tracking-widest ring-1 ${STATUS_COLORS[r.status]}`}>
                      <StatusIcon className="h-3 w-3 inline mr-1" />
                      {r.status}
                    </span>
                    <span className="shrink-0 rounded-md bg-surface-hover px-2 py-1 text-[10px] font-semibold uppercase tracking-widest text-muted ring-1 ring-border">
                      {r.entityType}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">
                        {r.entity?.name ?? "Unknown entity"}
                        {r.field && <span className="text-muted font-normal"> &middot; {r.field}</span>}
                      </p>
                      <p className="text-xs text-muted truncate">
                        {REASON_LABELS[r.reason] ?? r.reason}
                        {r.description && ` — ${r.description}`}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] text-muted">{r.user.name ?? r.user.email}</p>
                      <p className="text-[10px] text-muted/60">{new Date(r.createdAt).toLocaleDateString()}</p>
                    </div>
                    <ChevronDown className={`h-4 w-4 text-muted transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                  </button>

                  {/* Expanded details */}
                  {isExpanded && (
                    <div className="border-t border-border p-4 space-y-4 bg-background/50">
                      {/* Entity info */}
                      <div className="flex items-center gap-3">
                        {r.entity?.image && (
                          <img src={r.entity.image} alt="" className="h-12 w-12 rounded-lg ring-1 ring-border object-cover" />
                        )}
                        <div>
                          <p className="text-sm font-medium">{r.entity?.name ?? "Deleted entity"}</p>
                          {r.entity?.slug && (
                            <Link
                              href={`/${r.entityType}/${r.entity.slug}`}
                              className="text-xs text-accent hover:underline inline-flex items-center gap-1"
                            >
                              View {r.entityType} <ExternalLink className="h-3 w-3" />
                            </Link>
                          )}
                        </div>
                      </div>

                      {/* Report details */}
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <p className="text-muted uppercase tracking-widest text-[10px] font-semibold mb-1">Reason</p>
                          <p className="text-foreground">{REASON_LABELS[r.reason] ?? r.reason}</p>
                        </div>
                        <div>
                          <p className="text-muted uppercase tracking-widest text-[10px] font-semibold mb-1">Field</p>
                          <p className="text-foreground">{r.field ?? "General"}</p>
                        </div>
                        <div className="col-span-2">
                          <p className="text-muted uppercase tracking-widest text-[10px] font-semibold mb-1">Description</p>
                          <p className="text-foreground">{r.description ?? "No description provided"}</p>
                        </div>
                        <div>
                          <p className="text-muted uppercase tracking-widest text-[10px] font-semibold mb-1">Reporter</p>
                          <p className="text-foreground">{r.user.name ?? "Unknown"} ({r.user.email})</p>
                        </div>
                        <div>
                          <p className="text-muted uppercase tracking-widest text-[10px] font-semibold mb-1">Reported</p>
                          <p className="text-foreground">{new Date(r.createdAt).toLocaleString()}</p>
                        </div>
                      </div>

                      {/* Admin note */}
                      <div>
                        <p className="text-muted uppercase tracking-widest text-[10px] font-semibold mb-2">Admin Note</p>
                        <div className="flex items-start gap-2">
                          <textarea
                            value={adminNotes[r.id] ?? r.adminNote ?? ""}
                            onChange={(e) => setAdminNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                            placeholder="Add a note..."
                            rows={2}
                            className="flex-1 rounded-xl bg-surface py-2 px-3 text-sm text-foreground placeholder:text-muted ring-1 ring-border outline-none transition-all focus:ring-accent resize-none"
                          />
                          <button
                            onClick={() => updateReport(r.id, { adminNote: adminNotes[r.id] ?? r.adminNote ?? "" })}
                            disabled={isUpdating}
                            className="shrink-0 rounded-xl bg-surface ring-1 ring-border px-3 py-2 text-xs font-medium text-muted hover:text-foreground hover:bg-white/[0.04] transition-all disabled:opacity-40"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 pt-2">
                        {r.status !== "resolved" && (
                          <button
                            onClick={() => updateReport(r.id, { status: "resolved" })}
                            disabled={isUpdating}
                            className="rounded-xl bg-green-500/10 ring-1 ring-green-500/20 px-4 py-2 text-xs font-medium text-green-400 hover:bg-green-500/20 transition-all disabled:opacity-40 flex items-center gap-1.5"
                          >
                            <CheckCircle className="h-3.5 w-3.5" />
                            Resolve
                          </button>
                        )}
                        {r.status !== "dismissed" && (
                          <button
                            onClick={() => updateReport(r.id, { status: "dismissed" })}
                            disabled={isUpdating}
                            className="rounded-xl bg-zinc-500/10 ring-1 ring-zinc-500/20 px-4 py-2 text-xs font-medium text-zinc-400 hover:bg-zinc-500/20 transition-all disabled:opacity-40 flex items-center gap-1.5"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Dismiss
                          </button>
                        )}
                        {r.status !== "open" && (
                          <button
                            onClick={() => updateReport(r.id, { status: "open" })}
                            disabled={isUpdating}
                            className="rounded-xl ring-1 ring-border px-4 py-2 text-xs font-medium text-muted hover:text-foreground hover:bg-white/[0.04] transition-all disabled:opacity-40 flex items-center gap-1.5"
                          >
                            <Clock className="h-3.5 w-3.5" />
                            Reopen
                          </button>
                        )}
                        <div className="flex-1" />
                        <button
                          onClick={() => deleteReport(r.id)}
                          disabled={isUpdating}
                          className="rounded-xl ring-1 ring-red-500/20 px-3 py-2 text-xs font-medium text-red-400 hover:bg-red-500/10 transition-all disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {pages > 1 && (
          <div className="flex items-center justify-center gap-2 mt-6">
            {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                onClick={() => setPage(p)}
                className={`h-8 w-8 rounded-lg text-xs font-medium transition-all ${
                  page === p ? "bg-accent text-white" : "ring-1 ring-border text-muted hover:text-foreground"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        )}

        <Toolbox />
        <PipelineGraph />
      </div>
    </AppShell>
  );
}
