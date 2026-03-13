"use client";
import { useI18n } from "../../lib/i18n";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const ACTION_STYLES: Record<string, { emoji: string; color: string }> = {
  create: { emoji: "➕", color: "#34D399" },
  update: { emoji: "✏️", color: "#38BDF8" },
  delete: { emoji: "🗑️", color: "#F87171" },
  import: { emoji: "📥", color: "#A78BFA" },
  payment: { emoji: "💰", color: "#FBBF24" },
  return: { emoji: "↩️", color: "#F59E0B" },
};

export default function AuditPage() {
  const { t, lang } = useI18n();
  const [logs, setLogs] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [entity, setEntity] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  async function load() {
    const params = new URLSearchParams({ page: String(page) });
    if (entity) params.set("entity", entity);
    if (action) params.set("action", action);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    try { const data = await fetch(`/api/audit?${params}`).then(r => r.json()); setLogs(data.logs); setTotal(data.total); setPages(data.pages); } catch {}
  }

  useEffect(() => { load(); }, [page, entity, action, from, to]);

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      <div className="flex items-center justify-between mb-8 section-animate">
        <div>
          <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>{total} entries</p>
          <h1 className="text-2xl font-extrabold text-white">{t("audit_title")}</h1>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <select value={entity} onChange={e => { setEntity(e.target.value); setPage(1); }}
          className="px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
          <option value="" style={{ background: "#0A0F1E" }}>All Entities</option>
          {["invoice", "customer", "glassItem", "supplier", "purchaseOrder", "return", "user", "vehicle"].map(e => (
            <option key={e} value={e} style={{ background: "#0A0F1E" }}>{e}</option>
          ))}
        </select>
        <select value={action} onChange={e => { setAction(e.target.value); setPage(1); }}
          className="px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
          <option value="" style={{ background: "#0A0F1E" }}>All Actions</option>
          {["create", "update", "delete", "import", "payment", "return"].map(a => (
            <option key={a} value={a} style={{ background: "#0A0F1E" }}>{a}</option>
          ))}
        </select>
        <input type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(1); }}
          className="px-3 py-3 rounded-2xl text-xs text-white focus:outline-none"
          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
        <input type="date" value={to} onChange={e => { setTo(e.target.value); setPage(1); }}
          className="px-3 py-3 rounded-2xl text-xs text-white focus:outline-none"
          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
      </div>

      <div className="rounded-3xl border overflow-hidden" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
        <div className="space-y-0">
          {logs.length === 0 ? (
            <p className="text-center py-16" style={{ color: "rgba(255,255,255,0.2)" }}>No audit logs found</p>
          ) : logs.map(log => {
            const st = ACTION_STYLES[log.action] || { emoji: "📝", color: "rgba(255,255,255,0.5)" };
            return (
              <div key={log.id} className="border-b px-6 py-4 cursor-pointer hover:bg-white/[0.02]"
                style={{ borderColor: "rgba(255,255,255,0.04)" }}
                onClick={() => setExpanded(expanded === log.id ? null : log.id)}>
                <div className="flex items-center gap-4">
                  <span className="text-lg">{st.emoji}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold" style={{ color: st.color }}>{log.action}</span>
                      <span className="px-2 py-0.5 rounded-lg text-xs font-semibold" style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.5)" }}>{log.entity}</span>
                      {log.note && <span className="text-xs truncate" style={{ color: "rgba(255,255,255,0.4)" }}>{log.note}</span>}
                    </div>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-xs" style={{ color: "rgba(255,255,255,0.25)" }}>{new Date(log.createdAt).toLocaleString()}</span>
                      {log.user && <span className="text-xs font-semibold" style={{ color: "rgba(255,255,255,0.35)" }}>by {log.user.displayName}</span>}
                    </div>
                  </div>
                </div>

                {expanded === log.id && (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    {log.before && (
                      <div className="p-3 rounded-xl" style={{ background: "rgba(248,113,113,0.05)" }}>
                        <p className="text-xs font-bold mb-1" style={{ color: "#F87171" }}>Before</p>
                        <pre className="text-xs whitespace-pre-wrap" style={{ color: "rgba(255,255,255,0.4)" }}>{JSON.stringify(JSON.parse(log.before), null, 2)}</pre>
                      </div>
                    )}
                    {log.after && (
                      <div className="p-3 rounded-xl" style={{ background: "rgba(52,211,153,0.05)" }}>
                        <p className="text-xs font-bold mb-1" style={{ color: "#34D399" }}>After</p>
                        <pre className="text-xs whitespace-pre-wrap" style={{ color: "rgba(255,255,255,0.4)" }}>{JSON.stringify(JSON.parse(log.after), null, 2)}</pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {pages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
            <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>Page {page} of {pages} · {total} entries</p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="p-2 rounded-xl disabled:opacity-30" style={{ background: "rgba(255,255,255,0.05)" }}>
                <ChevronLeft className="w-4 h-4 text-white" />
              </button>
              <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page === pages} className="p-2 rounded-xl disabled:opacity-30" style={{ background: "rgba(255,255,255,0.05)" }}>
                <ChevronRight className="w-4 h-4 text-white" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
