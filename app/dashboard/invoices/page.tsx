"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, X, Printer, Share2, RotateCcw, DollarSign } from "lucide-react";
import { useI18n } from "../../lib/i18n";

export default function InvoicesPage() {
  const { t, lang } = useI18n();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [payment, setPayment] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  // Slide-out panel
  const [panelInvoice, setPanelInvoice] = useState<any>(null);
  const [panelLoading, setPanelLoading] = useState(false);

  async function load() {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), q, status: "active" });
    if (payment) params.set("payment", payment);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    try {
      const res = await fetch(`/api/invoices?${params}`);
      const data = await res.json();
      setInvoices(data.invoices || []); setTotal(data.total || 0); setPages(data.pages || 1);
    } catch {}
    setLoading(false);
  }

  useEffect(() => { load(); }, [q, payment, from, to, page]);

  const openPanel = async (inv: any) => {
    setPanelLoading(true);
    setPanelInvoice(inv);
    try { const res = await fetch(`/api/invoices/${inv.id}`); setPanelInvoice(await res.json()); } catch {}
    setPanelLoading(false);
  };

  const paidPct = panelInvoice ? Math.min(100, (panelInvoice.paidAmount / panelInvoice.totalAmount) * 100) : 0;

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      <style>{`
        @keyframes slideIn { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        .panel-slide { animation: slideIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        @keyframes ringFill { from { stroke-dashoffset: 251; } }
        @keyframes statsBarIn { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }
        .stats-bar { animation: statsBarIn 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      `}</style>

      <div className="flex items-center justify-between mb-8 section-animate">
        <div>
          <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>{total} {t("nav_invoices")}</p>
          <h1 className="text-2xl font-extrabold text-white">{t("invoices_title")}</h1>
        </div>
        <Link href="/dashboard/invoices/new" className="btn-animated flex items-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-bold text-white" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)", boxShadow: "0 8px 24px rgba(14,165,233,0.2)" }}>
          <Plus className="w-4 h-4" /> {t("new_invoice")}
        </Link>
      </div>

      {/* Summary Stats Bar */}
      {!loading && invoices.length > 0 && (
        <div className="stats-bar grid grid-cols-3 gap-3 mb-6">
          {[
            { label: t("total"), value: `$${invoices.reduce((s, i) => s + i.totalAmount, 0).toFixed(0)}`, color: "#34D399", bg: "rgba(52,211,153,0.08)" },
            { label: t("paid_status"), value: `$${invoices.reduce((s, i) => s + i.paidAmount, 0).toFixed(0)}`, color: "#38BDF8", bg: "rgba(56,189,248,0.08)" },
            { label: t("balance_due"), value: `$${invoices.reduce((s, i) => s + (i.totalAmount - i.paidAmount), 0).toFixed(0)}`, color: "#F87171", bg: "rgba(248,113,113,0.08)" },
          ].map((s, i) => (
            <div key={s.label} className="rounded-2xl px-4 py-3 border text-center transition-all hover:scale-[1.02]" style={{ background: s.bg, borderColor: `${s.color}15` }}>
              <p className="text-lg font-black" style={{ color: s.color }}>{s.value}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.3)" }}>{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-4 top-3.5 w-4 h-4" style={{ color: "rgba(255,255,255,0.3)" }} />
          <input type="text" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} placeholder={t("search_invoice")}
            className="w-full pl-11 pr-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
        </div>
        {["", "paid", "partial", "unpaid"].map(p => (
          <button key={p} onClick={() => { setPayment(p); setPage(1); }}
            className="px-4 py-3 rounded-2xl text-xs font-bold"
            style={payment === p ? { background: "linear-gradient(135deg, #0EA5E9, #6366F1)", color: "white" } : { background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.45)", border: "1px solid rgba(255,255,255,0.08)" }}>
            {!p ? t("all") : p === "paid" ? t("paid_status") : p === "partial" ? t("partial") : t("unpaid")}
          </button>
        ))}
        <input type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(1); }}
          className="px-3 py-3 rounded-2xl text-xs text-white focus:outline-none"
          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
        <input type="date" value={to} onChange={e => { setTo(e.target.value); setPage(1); }}
          className="px-3 py-3 rounded-2xl text-xs text-white focus:outline-none"
          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
      </div>

      <div className="flex gap-0">
        {/* Table */}
        <div className={`rounded-3xl border overflow-hidden transition-all duration-300 ${panelInvoice ? "flex-1 min-w-0" : "w-full"}`} style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: "rgba(255,255,255,0.03)" }}>
                {[t("invoice") + " #", t("customer"), t("items"), t("total"), t("paid"), t("balance"), t("date"), t("status")].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide" style={{ color: "rgba(255,255,255,0.25)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="text-center py-16">
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-48 h-4 skeleton" />
                    <div className="w-40 h-4 skeleton" />
                    <div className="w-44 h-4 skeleton" />
                  </div>
                </td></tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-20">
                    <p className="text-5xl mb-3 float-animation">🧾</p>
                    <p className="font-bold" style={{ color: "rgba(255,255,255,0.25)" }}>{t("no_invoices")}</p>
                  </td>
                </tr>
              ) : invoices.map(inv => {
                const balance = inv.totalAmount - inv.paidAmount;
                const isActive = panelInvoice?.id === inv.id;
                return (
                  <tr key={inv.id} onClick={() => openPanel(inv)}
                    className="anim-row border-t cursor-pointer"
                    style={{ borderColor: "rgba(255,255,255,0.04)", background: isActive ? "rgba(14,165,233,0.06)" : "transparent" }}>
                    <td className="px-4 py-4"><span className="font-black font-mono text-sm transition-colors hover:text-sky-300" style={{ color: "#38BDF8" }}>{inv.number}</span></td>
                    <td className="px-4 py-4 font-semibold text-white">{inv.customer.name}</td>
                    <td className="px-4 py-4"><span className="px-2.5 py-1 rounded-xl text-xs font-bold transition-all hover:scale-110" style={{ background: "rgba(167,139,250,0.15)", color: "#A78BFA" }}>{inv.items.length}</span></td>
                    <td className="px-4 py-4 font-extrabold" style={{ color: "#34D399" }}>${inv.totalAmount.toFixed(2)}</td>
                    <td className="px-4 py-4 font-bold" style={{ color: "#34D399" }}>${inv.paidAmount.toFixed(2)}</td>
                    <td className="px-4 py-4">
                      {balance > 0 ? <span className="font-bold" style={{ color: "#F87171", textShadow: "0 0 10px rgba(248,113,113,0.2)" }}>${balance.toFixed(2)}</span> : <span style={{ color: "#34D399" }}>✓</span>}
                    </td>
                    <td className="px-4 py-4 text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{new Date(inv.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</td>
                    <td className="px-4 py-4">
                      <span className="px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all" style={{
                        background: balance <= 0 ? "rgba(52,211,153,0.12)" : inv.paidAmount > 0 ? "rgba(251,191,36,0.12)" : "rgba(248,113,113,0.12)",
                        color: balance <= 0 ? "#34D399" : inv.paidAmount > 0 ? "#FBBF24" : "#F87171",
                      }}>
                        <span className="w-1.5 h-1.5 rounded-full" style={{
                          background: balance <= 0 ? "#34D399" : inv.paidAmount > 0 ? "#FBBF24" : "#F87171",
                          boxShadow: `0 0 6px ${balance <= 0 ? "#34D399" : inv.paidAmount > 0 ? "#FBBF24" : "#F87171"}`,
                        }} />
                        {balance <= 0 ? t("paid_status") : inv.paidAmount > 0 ? t("partial") : t("unpaid")}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {pages > 1 && (
            <div className="flex items-center justify-between px-6 py-4 border-t" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
              <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>{t("page_of", { page, pages })}</p>
              <div className="flex gap-2">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1 rounded-xl text-sm disabled:opacity-30" style={{ background: "rgba(255,255,255,0.05)", color: "white" }}>{t("prev")}</button>
                <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page === pages} className="px-3 py-1 rounded-xl text-sm disabled:opacity-30" style={{ background: "rgba(255,255,255,0.05)", color: "white" }}>{t("next")}</button>
              </div>
            </div>
          )}
        </div>

        {/* Update #9: Slide-Out Preview Panel */}
        {panelInvoice && (
          <div className="panel-slide w-96 flex-shrink-0 ml-4 rounded-3xl border overflow-hidden" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(99,102,241,0.15)" }}>
            <div className="p-5 border-b flex items-center justify-between" style={{ borderColor: "rgba(255,255,255,0.06)", background: "linear-gradient(135deg, rgba(14,165,233,0.05), rgba(99,102,241,0.05))" }}>
              <div>
                <p className="text-xs font-semibold uppercase" style={{ color: "rgba(255,255,255,0.3)" }}>{t("invoice_preview")}</p>
                <p className="text-xl font-black" style={{ color: "#38BDF8" }}>{panelInvoice.number}</p>
              </div>
              <button onClick={() => setPanelInvoice(null)} className="p-2 rounded-xl" style={{ background: "rgba(255,255,255,0.05)" }}>
                <X className="w-4 h-4" style={{ color: "rgba(255,255,255,0.4)" }} />
              </button>
            </div>

            <div className="p-5 max-h-[calc(100vh-250px)] overflow-y-auto space-y-5">
              {panelLoading ? (
                <p className="text-center py-10" style={{ color: "rgba(255,255,255,0.3)" }}>{t("loading")}</p>
              ) : (
                <>
                  {/* Payment Progress Ring */}
                  <div className="flex items-center gap-4">
                    <div className="relative w-20 h-20 flex-shrink-0">
                      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                        <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
                        <circle cx="50" cy="50" r="40" fill="none"
                          stroke={paidPct >= 100 ? "#34D399" : paidPct > 0 ? "#FBBF24" : "#F87171"}
                          strokeWidth="8" strokeLinecap="round"
                          strokeDasharray="251" strokeDashoffset={251 - (251 * paidPct / 100)}
                          style={{ animation: "ringFill 1s ease-out" }} />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-sm font-black text-white">{paidPct.toFixed(0)}%</span>
                      </div>
                    </div>
                    <div>
                      <p className="text-2xl font-extrabold" style={{ color: "#34D399" }}>${panelInvoice.totalAmount.toFixed(2)}</p>
                      <p className="text-xs" style={{ color: "#34D399" }}>
                        {t("paid_status")}: ${panelInvoice.paidAmount.toFixed(2)}
                      </p>
                      {panelInvoice.totalAmount - panelInvoice.paidAmount > 0 && (
                        <p className="text-sm font-extrabold mt-1" style={{ color: "#F87171" }}>
                          {t("still_owes")}: ${(panelInvoice.totalAmount - panelInvoice.paidAmount).toFixed(2)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Big remaining balance banner */}
                  {panelInvoice.totalAmount - panelInvoice.paidAmount > 0 && (
                    <div className="rounded-xl p-3 text-center" style={{ background: "rgba(248,113,113,0.08)", border: "1px dashed rgba(248,113,113,0.3)" }}>
                      <p className="text-[10px] font-bold uppercase" style={{ color: "#F87171" }}>{t("remaining_balance")}</p>
                      <p className="text-2xl font-black" style={{ color: "#F87171" }}>${(panelInvoice.totalAmount - panelInvoice.paidAmount).toFixed(2)}</p>
                    </div>
                  )}

                  {/* Customer */}
                  <div className="rounded-2xl p-3" style={{ background: "rgba(255,255,255,0.03)" }}>
                    <p className="text-xs font-semibold uppercase mb-1" style={{ color: "rgba(255,255,255,0.25)" }}>{t("customer")}</p>
                    <p className="font-bold text-white">{panelInvoice.customer?.name}</p>
                    {panelInvoice.customer?.phone && <p className="text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>📞 {panelInvoice.customer.phone}</p>}
                  </div>

                  {/* Date */}
                  <div className="flex justify-between text-sm">
                    <span style={{ color: "rgba(255,255,255,0.4)" }}>{t("date")}</span>
                    <span className="text-white font-medium">{new Date(panelInvoice.date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</span>
                  </div>

                  {/* Items */}
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: "rgba(255,255,255,0.25)" }}>{t("items")} ({panelInvoice.items?.length || 0})</p>
                    <div className="space-y-2">
                      {panelInvoice.items?.map((item: any, i: number) => (
                        <div key={item.id} className="flex items-center justify-between py-2 border-b" style={{ borderColor: "rgba(255,255,255,0.04)" }}>
                          <div className="flex-1 min-w-0 mr-3">
                            <p className="text-xs font-bold text-white truncate">{item.glassItem?.description || "—"}</p>
                            <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.3)" }}>{item.glassItem?.partCode} × {item.quantity}</p>
                          </div>
                          <span className="text-xs font-bold" style={{ color: "#34D399" }}>${item.total.toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {panelInvoice.notes && (
                    <div className="rounded-2xl p-3" style={{ background: "rgba(255,255,255,0.03)" }}>
                      <p className="text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>📝 {panelInvoice.notes}</p>
                    </div>
                  )}

                  {/* Quick Actions */}
                  <div className="grid grid-cols-2 gap-2">
                    <Link href={`/dashboard/invoices/${panelInvoice.id}`}
                      className="flex items-center justify-center gap-2 py-3 rounded-2xl text-xs font-bold text-white"
                      style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>
                      {t("view_full")}
                    </Link>
                    <Link href={`/dashboard/invoices/${panelInvoice.id}/print`}
                      className="flex items-center justify-center gap-2 py-3 rounded-2xl text-xs font-bold"
                      style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.6)" }}>
                      <Printer className="w-3.5 h-3.5" /> {t("print")}
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
