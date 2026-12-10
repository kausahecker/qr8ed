"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import AppShell from "@/components/app-shell";
import { Shield, Flag, CheckCircle, XCircle, Clock, ChevronDown, Loader2, Trash2, MessageSquare, ExternalLink, Filter, Wrench, Terminal } from "lucide-react";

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
      </div>
    </AppShell>
  );
}
