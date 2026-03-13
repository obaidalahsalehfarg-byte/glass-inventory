"use client";
import { useI18n } from "../../lib/i18n";
import { useEffect, useState } from "react";
import * as XLSX from "xlsx";

export default function ReportsPage() {
  const { t, lang } = useI18n();  const [stats, setStats] = useState<any>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  async function load() {
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    try { const data = await fetch(`/api/stats?${params}`).then(r => r.json()); setStats(data); } catch {}
  }

  useEffect(() => { load(); }, [from, to]);

  const exportReport = () => {
    if (!stats) return;
    const rows = [
      ["Glass Inventory — Report"],
      [from ? `From: ${from}` : "All Time", to ? `To: ${to}` : ""],
      [""],
      ["KPI", "Value"],
      ["Total Revenue", stats.totalRevenue],
      ["Total Cost", stats.totalCost],
      ["Net Profit", stats.totalProfit],
      ["Profit Margin", stats.totalRevenue > 0 ? `${((stats.totalProfit / stats.totalRevenue) * 100).toFixed(1)}%` : "N/A"],
      ["Total Paid", stats.totalPaid],
      ["Balance Due", stats.totalBalance],
      [""],
      ["Monthly Breakdown"],
      ["Month", "Revenue", "Cost", "Invoices"],
      ...Object.entries(stats.monthlyData || {}).map(([m, d]: [string, any]) => [m, d.revenue, d.cost, d.count]),
      [""],
      ["Top Customers"],
      ["Name", "Revenue", "Invoices"],
      ...(stats.topCustomers || []).map((c: any) => [c.name, c.total, c.count]),
      [""],
      ["Profit by Glass Type"],
      ["Type", "Revenue", "Cost", "Quantity"],
      ...Object.entries(stats.profitByType || {}).map(([t, d]: [string, any]) => [t, d.revenue, d.cost, d.count]),
      [""],
      ["Accounts Receivable Aging"],
      ["Period", "Amount"],
      ["Current (0-30 days)", stats.aging?.current],
      ["31-60 days", stats.aging?.days30],
      ["61-90 days", stats.aging?.days60],
      ["90+ days", stats.aging?.days90plus],
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Report");
    XLSX.writeFile(wb, `report-${new Date().toISOString().split("T")[0]}.xlsx`);
  };

  const months = stats ? Object.entries(stats.monthlyData || {}) : [];
  const maxRev = Math.max(...months.map(([, d]: any) => d.revenue), 1);

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      <div className="flex items-center justify-between mb-8 flex-wrap gap-3">
        <div>
          <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Analytics & Insights</p>
          <h1 className="text-2xl font-extrabold text-white">{t("reports_title")}</h1>
        </div>
        <div className="flex gap-3 items-center flex-wrap">
          <input type="date" value={from} onChange={e => setFrom(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs text-white focus:outline-none"
            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
          <span className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>to</span>
          <input type="date" value={to} onChange={e => setTo(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs text-white focus:outline-none"
            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
          {(from || to) && (
            <button onClick={() => { setFrom(""); setTo(""); }} className="text-xs font-bold" style={{ color: "#F87171" }}>Clear</button>
          )}
          <button onClick={exportReport} className="px-4 py-2 rounded-xl text-xs font-bold text-white" style={{ background: "linear-gradient(135deg, #059669, #34D399)" }}>
            📥 Export Excel
          </button>
        </div>
      </div>

      {!stats ? <p style={{ color: "rgba(255,255,255,0.3)" }}>Loading...</p> : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {[
              { label: "Total Revenue", value: `$${stats.totalRevenue.toFixed(0)}`, color: "#38BDF8" },
              { label: "Total Cost", value: `$${stats.totalCost.toFixed(0)}`, color: "#F87171" },
              { label: "Net Profit", value: `$${stats.totalProfit.toFixed(0)}`, color: "#34D399" },
              { label: "Profit Margin", value: stats.totalRevenue > 0 ? `${((stats.totalProfit / stats.totalRevenue) * 100).toFixed(1)}%` : "—", color: "#FBBF24" },
              { label: "This Month", value: `$${(stats.monthlyRevenue || 0).toFixed(0)}`, color: "#A78BFA" },
              { label: "Balance Due", value: `$${stats.totalBalance.toFixed(0)}`, color: "#F87171" },
              { label: "Returns", value: `$${(stats.totalReturns?.amount || 0).toFixed(0)}`, color: "#FBBF24" },
              { label: "Invoices", value: stats.totalInvoices, color: "#38BDF8" },
            ].map(k => (
              <div key={k.label} className="rounded-3xl p-5 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
                <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "rgba(255,255,255,0.3)" }}>{k.label}</p>
                <p className="text-3xl font-extrabold" style={{ color: k.color }}>{k.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Monthly Revenue Chart */}
            <div className="rounded-3xl p-6 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
              <h2 className="font-bold text-white mb-6">Monthly Revenue & Cost</h2>
              <div className="flex items-end gap-2 h-48">
                {months.map(([month, data]: any) => (
                  <div key={month} className="flex-1 flex flex-col items-center gap-1">
                    <p className="text-xs font-bold" style={{ color: "#38BDF8", minHeight: "16px" }}>{data.revenue > 0 ? `$${data.revenue.toFixed(0)}` : ""}</p>
                    <div className="w-full flex flex-col gap-0.5">
                      <div className="w-full rounded-t-lg" style={{ height: `${Math.max(3, (data.revenue / maxRev) * 130)}px`, background: "linear-gradient(to top, #6366F1, #0EA5E9)" }} />
                      {data.cost > 0 && <div className="w-full rounded-b-lg" style={{ height: `${Math.max(2, (data.cost / maxRev) * 130)}px`, background: "rgba(248,113,113,0.4)" }} />}
                    </div>
                    <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>{month}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-4 mt-3">
                <span className="flex items-center gap-1 text-xs"><span className="w-3 h-3 rounded" style={{ background: "#0EA5E9" }} /> Revenue</span>
                <span className="flex items-center gap-1 text-xs"><span className="w-3 h-3 rounded" style={{ background: "rgba(248,113,113,0.4)" }} /> Cost</span>
              </div>
            </div>

            {/* Top Customers */}
            <div className="rounded-3xl p-6 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
              <h2 className="font-bold text-white mb-6">Top Customers</h2>
              {(stats.topCustomers || []).length === 0 ? (
                <p className="text-center py-8" style={{ color: "rgba(255,255,255,0.2)" }}>No data</p>
              ) : (stats.topCustomers || []).map((c: any, i: number) => {
                const maxC = stats.topCustomers[0]?.total || 1;
                return (
                  <div key={c.name} className="mb-4">
                    <div className="flex justify-between mb-1.5">
                      <span className="text-sm font-semibold text-white">{i < 3 ? ["🥇","🥈","🥉"][i] : `${i+1}.`} {c.name}</span>
                      <span className="text-sm font-extrabold" style={{ color: "#34D399" }}>${c.total.toFixed(0)}</span>
                    </div>
                    <div className="h-2 rounded-full" style={{ background: "rgba(255,255,255,0.05)" }}>
                      <div className="h-2 rounded-full" style={{ width: `${(c.total / maxC) * 100}%`, background: i === 0 ? "#0EA5E9" : "#6366F1" }} />
                    </div>
                    <div className="flex justify-between mt-1">
                      <p className="text-xs" style={{ color: "rgba(255,255,255,0.25)" }}>{c.count} invoices</p>
                      <p className="text-xs" style={{ color: c.paid < c.total ? "#F87171" : "rgba(255,255,255,0.25)" }}>
                        {c.paid < c.total ? `Owes $${(c.total - c.paid).toFixed(0)}` : "✅"}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Profit by Glass Type */}
            <div className="rounded-3xl p-6 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
              <h2 className="font-bold text-white mb-6">Profit by Glass Type</h2>
              {Object.entries(stats.profitByType || {}).map(([type, data]: [string, any]) => {
                const profit = data.revenue - data.cost;
                const margin = data.revenue > 0 ? (profit / data.revenue) * 100 : 0;
                return (
                  <div key={type} className="mb-4 p-3 rounded-2xl" style={{ background: "rgba(255,255,255,0.03)" }}>
                    <div className="flex justify-between mb-2">
                      <span className="text-sm font-bold text-white capitalize">{type === "front" ? "🚗 Front" : type === "rear" ? "🔙 Rear" : "📦 Box"}</span>
                      <span className="text-sm font-bold" style={{ color: profit >= 0 ? "#34D399" : "#F87171" }}>${profit.toFixed(0)} ({margin.toFixed(1)}%)</span>
                    </div>
                    <div className="flex gap-4 text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>
                      <span>Revenue: ${data.revenue.toFixed(0)}</span>
                      <span>Cost: ${data.cost.toFixed(0)}</span>
                      <span>{data.count} sold</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Accounts Receivable Aging */}
            <div className="rounded-3xl p-6 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
              <h2 className="font-bold text-white mb-6">Accounts Receivable Aging</h2>
              {stats.aging && (
                <div className="space-y-3">
                  {[
                    { label: "Current (0-30 days)", value: stats.aging.current, color: "#34D399" },
                    { label: "31-60 days", value: stats.aging.days30, color: "#FBBF24" },
                    { label: "61-90 days", value: stats.aging.days60, color: "#F59E0B" },
                    { label: "90+ days", value: stats.aging.days90plus, color: "#F87171" },
                  ].map(a => {
                    const total = stats.aging.current + stats.aging.days30 + stats.aging.days60 + stats.aging.days90plus;
                    return (
                      <div key={a.label}>
                        <div className="flex justify-between mb-1">
                          <span className="text-sm" style={{ color: "rgba(255,255,255,0.5)" }}>{a.label}</span>
                          <span className="text-sm font-bold" style={{ color: a.color }}>${a.value.toFixed(2)}</span>
                        </div>
                        <div className="h-2 rounded-full" style={{ background: "rgba(255,255,255,0.05)" }}>
                          <div className="h-2 rounded-full" style={{ width: `${total > 0 ? (a.value / total) * 100 : 0}%`, background: a.color }} />
                        </div>
                      </div>
                    );
                  })}
                  <div className="mt-4 p-3 rounded-2xl text-center" style={{ background: "rgba(248,113,113,0.06)" }}>
                    <p className="text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>Total Outstanding</p>
                    <p className="text-2xl font-extrabold" style={{ color: "#F87171" }}>
                      ${(stats.aging.current + stats.aging.days30 + stats.aging.days60 + stats.aging.days90plus).toFixed(2)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Top selling items */}
          <div className="rounded-3xl p-6 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
            <h2 className="font-bold text-white mb-6">🏆 Top Selling Items</h2>
            {stats.topItems.length === 0 ? (
              <p className="text-center py-6" style={{ color: "rgba(255,255,255,0.2)" }}>No sales data</p>
            ) : (
              <div className="space-y-3">
                {stats.topItems.map((t: any, i: number) => (
                  <div key={t.glassItemId} className="flex items-center gap-4">
                    <span className="text-sm w-6">{i < 3 ? ["🥇","🥈","🥉"][i] : `${i+1}.`}</span>
                    <p className="flex-1 text-sm font-medium text-white truncate">{t.item?.description || "—"}</p>
                    <p className="text-xs font-mono" style={{ color: "rgba(255,255,255,0.3)" }}>{t.item?.partCode}</p>
                    <p className="text-sm font-bold w-20 text-right" style={{ color: "#38BDF8" }}>{t._sum.quantity} sold</p>
                    <p className="text-sm font-bold w-24 text-right" style={{ color: "#34D399" }}>${(t._sum.total || 0).toFixed(0)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
