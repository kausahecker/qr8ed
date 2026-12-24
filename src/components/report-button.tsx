"use client";

import { useState } from "react";
import { Flag, X, Loader2, Check } from "lucide-react";

const REASONS = [
  { value: "wrong_data", label: "Wrong data" },
  { value: "wrong_match", label: "Wrong match / wrong artist" },
  { value: "missing_data", label: "Missing data" },
  { value: "duplicate", label: "Duplicate entry" },
  { value: "other", label: "Other" },
] as const;

type Props = {
  entityType: "track" | "artist" | "release" | "snippet";
  entityId: string;
  entityName: string;
  fields?: { value: string; label: string }[];
};

export default function ReportButton({ entityType, entityId, entityName, fields }: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [field, setField] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async () => {
    if (!reason) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType,
          entityId,
          field: field || null,
          reason,
          description: description.trim() || null,
        }),
      });
      if (res.ok) {
        setSubmitted(true);
        setTimeout(() => { setOpen(false); setSubmitted(false); setReason(""); setField(""); setDescription(""); }, 1500);
      }
    } catch {}
    setSubmitting(false);
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground active:text-foreground transition-colors press"
      >
        <Flag className="h-3 w-3" />
        Report an issue
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={() => setOpen(false)} />
          <div className="relative z-10 w-full max-w-sm mx-4 rounded-2xl bg-surface ring-1 ring-border shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <div className="flex items-center gap-2">
                <Flag className="h-4 w-4 text-red-400" />
                <h3 className="text-sm font-bold tracking-tight">Report Issue</h3>
              </div>
              <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground active:text-foreground transition-colors p-1.5 rounded-lg hover:bg-white/[0.04] active:bg-white/[0.04]">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-muted">
                Reporting: <span className="text-foreground font-medium">{entityName}</span>
                <span className="text-muted"> ({entityType})</span>
              </p>

              {fields && fields.length > 0 && (
                <div>
                  <label className="block text-[11px] font-semibold text-muted uppercase tracking-widest mb-2">
                    Which field?
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() => setField("")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                        !field ? "bg-accent text-white" : "ring-1 ring-border text-muted hover:text-foreground active:text-foreground hover:bg-white/[0.04] active:bg-white/[0.04]"
                      }`}
                    >
                      General
                    </button>
                    {fields.map((f) => (
                      <button
                        key={f.value}
                        onClick={() => setField(f.value)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                          field === f.value ? "bg-accent text-white" : "ring-1 ring-border text-muted hover:text-foreground active:text-foreground hover:bg-white/[0.04] active:bg-white/[0.04]"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-muted uppercase tracking-widest mb-2">
                  What&apos;s wrong?
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {REASONS.map((r) => (
                    <button
                      key={r.value}
                      onClick={() => setReason(r.value)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                        reason === r.value ? "bg-accent text-white" : "ring-1 ring-border text-muted hover:text-foreground active:text-foreground hover:bg-white/[0.04] active:bg-white/[0.04]"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-muted uppercase tracking-widest mb-2">
                  Details (optional)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the issue..."
                  rows={3}
                  className="w-full rounded-xl bg-background py-2.5 px-3 text-sm text-foreground placeholder:text-muted ring-1 ring-border outline-none transition-all focus:ring-accent resize-none"
                />
              </div>

              <button
                onClick={handleSubmit}
                disabled={!reason || submitting || submitted}
                className="w-full rounded-xl bg-red-500 px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-red-600 active:bg-red-600 disabled:opacity-40 flex items-center justify-center gap-2 press"
              >
                {submitted ? (
                  <>
                    <Check className="h-4 w-4" />
                    Reported
                  </>
                ) : submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Flag className="h-4 w-4" />
                    Submit Report
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
