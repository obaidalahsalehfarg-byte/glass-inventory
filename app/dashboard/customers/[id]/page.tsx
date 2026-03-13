"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, FileText, TrendingUp, DollarSign, Package, ShoppingCart } from "lucide-react";

export default function CustomerProfilePage() {
  const { id } = useParams();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/customers/${id}`).then(r => r.json()).then(d => { setData(d); setLoading(false); }).catch(() => setLoading(false));
  }, [id]);

  if (loading) return (
    <div className="flex items-center justify-center h-full" style={{ color: "rgba(255,255,255,0.3)" }}>Loading...</div>
  );
  if (!data || data.error) return (
    <div className="flex items-center justify-center h-full" style={{ color: "rgba(255,255,255,0.3)" }}>Customer not found</div>
  );

  const { stats, invoices } = data;

  const CARDS = [
    { label: "Total Revenue", value: `$${stats.totalRevenue.toFixed(2)}`, icon: TrendingUp, color: "#38BDF8", glow: "rgba(56,189,248,0.1)" },
    { label: "Total Paid", value: `$${stats.totalPaid.toFixed(2)}`, icon: DollarSign, color: "#34D399", glow: "rgba(52,211,153,0.1)" },
    { label: "Balance Due", value: `$${stats.totalBalance.toFixed(2)}`, icon: DollarSign, color: stats.totalBalance > 0 ? "#F87171" : "#34D399", glow: stats.totalBalance > 0 ? "rgba(248,113,113,0.1)" : "rgba(52,211,153,0.1)" },
    { label: "Net Profit", value: `$${stats.totalProfit.toFixed(2)}`, icon: ShoppingCart, color: "#A78BFA", glow: "rgba(167,139,250,0.1)" },
    { label: "Invoices", value: stats.totalInvoices, icon: FileText, color: "#FBBF24", glow: "rgba(251,191,36,0.1)" },
    { label: "Glass Sold", value: `${stats.totalItems} pcs`, icon: Package, color: "#38BDF8", glow: "rgba(56,189,248,0.1)" },
  ];

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link href="/dashboard/customers" className="p-2 rounded-xl transition" style={{ background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.5)" }}>
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex items-center gap-4 flex-1">
          <div className="w-14 h-14 rounded-3xl flex items-center justify-center text-2xl font-black text-white flex-shrink-0"
            style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>
            {data.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white">{data.name}</h1>
            <div className="flex items-center gap-3 mt-1">
              {data.phone && <span className="text-sm" style={{ color: "rgba(255,255,255,0.4)" }}>📞 {data.phone}</span>}
              {data.address && <span className="text-sm" style={{ color: "rgba(255,255,255,0.4)" }}>📍 {data.address}</span>}
              <span className="text-xs" style={{ color: "rgba(255,255,255,0.25)" }}>Since {new Date(data.createdAt).toLocaleDateString()}</span>
            </div>
          </div>
        </div>
        <Link href="/dashboard/invoices/new" className="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-bold text-white"
          style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>
          + New Invoice
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {CARDS.map(c => (
          <div key={c.label} className="rounded-3xl p-5 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center mb-3" style={{ background: c.glow }}>
              <c.icon className="w-4 h-4" style={{ color: c.color }} />
            </div>
            <p className="text-2xl font-extrabold" style={{ color: c.label === "Net Profit" || c.label === "Profit Margin" ? (stats.totalProfit >= 0 ? "#34D399" : "#F87171") : c.color }}>{c.value}</p>
            <p className="text-xs font-semibold uppercase tracking-wide mt-1" style={{ color: "rgba(255,255,255,0.3)" }}>{c.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Invoices table */}
        <div className="lg:col-span-2 rounded-3xl border overflow-hidden" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
          <div className="px-6 py-4 border-b" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
            <h2 className="font-bold text-white">Invoice History</h2>
            <p className="text-xs mt-0.5" style={{ color: "rgba(255,255,255,0.3)" }}>{invoices.length} invoices total</p>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: "rgba(255,255,255,0.03)" }}>
                {["Invoice #", "Items", "Total", "Paid", "Balance", "Profit", "Date", ""].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide" style={{ color: "rgba(255,255,255,0.25)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {invoices.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-12" style={{ color: "rgba(255,255,255,0.2)" }}>No invoices yet</td></tr>
              ) : invoices.map((inv: any) => {
                const cost = inv.items.reduce((s: number, i: any) => s + (i.glassItem?.totalCost || 0) * i.quantity, 0);
                const profit = inv.totalAmount - cost;
                return (
                  <tr key={inv.id} className="border-t" style={{ borderColor: "rgba(255,255,255,0.04)" }}>
                    <td className="px-4 py-3 font-black font-mono text-sm" style={{ color: "#38BDF8" }}>{inv.number}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-1 rounded-lg text-xs font-bold" style={{ background: "rgba(167,139,250,0.1)", color: "#A78BFA" }}>
                        {inv.items.reduce((s: number, i: any) => s + i.quantity, 0)} pcs
                      </span>
                    </td>
                    <td className="px-4 py-3 font-bold" style={{ color: "#38BDF8" }}>${inv.totalAmount.toFixed(2)}</td>
                    <td className="px-4 py-3 font-bold" style={{ color: "#34D399" }}>${(inv.paidAmount || 0).toFixed(2)}</td>
                    <td className="px-4 py-3">
                      {(inv.totalAmount - (inv.paidAmount || 0)) > 0
                        ? <span className="px-2 py-1 rounded-lg text-xs font-bold" style={{ background: "rgba(248,113,113,0.1)", color: "#F87171" }}>${(inv.totalAmount - (inv.paidAmount || 0)).toFixed(2)}</span>
                        : <span className="px-2 py-1 rounded-lg text-xs font-bold" style={{ background: "rgba(52,211,153,0.1)", color: "#34D399" }}>✅ Paid</span>}
                    </td>
                    <td className="px-4 py-3 font-bold" style={{ color: profit >= 0 ? "#A78BFA" : "#F87171" }}>${profit.toFixed(2)}</td>
                    <td className="px-4 py-3 text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{new Date(inv.date).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}</td>
                    <td className="px-4 py-3">
                      <Link href={`/dashboard/invoices/${inv.id}`} className="text-xs font-bold px-3 py-1.5 rounded-xl" style={{ background: "rgba(56,189,248,0.1)", color: "#38BDF8" }}>View →</Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Right: Top glass + profit visual */}
        <div className="space-y-4">
          {/* Profit breakdown */}
          <div className="rounded-3xl p-5 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
            <h3 className="font-bold text-white text-sm mb-4">💰 Profit Breakdown</h3>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span style={{ color: "rgba(255,255,255,0.5)" }}>Revenue</span>
                  <span className="font-bold" style={{ color: "#38BDF8" }}>${stats.totalRevenue.toFixed(2)}</span>
                </div>
                <div className="h-2 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
                  <div className="h-2 rounded-full" style={{ width: "100%", background: "#38BDF8" }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span style={{ color: "rgba(255,255,255,0.5)" }}>Cost</span>
                  <span className="font-bold" style={{ color: "#F87171" }}>${stats.totalCost.toFixed(2)}</span>
                </div>
                <div className="h-2 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
                  <div className="h-2 rounded-full" style={{ width: `${stats.totalRevenue > 0 ? (stats.totalCost / stats.totalRevenue) * 100 : 0}%`, background: "#F87171" }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span style={{ color: "rgba(255,255,255,0.5)" }}>Net Profit</span>
                  <span className="font-bold" style={{ color: "#34D399" }}>${stats.totalProfit.toFixed(2)}</span>
                </div>
                <div className="h-2 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
                  <div className="h-2 rounded-full" style={{ width: `${stats.totalRevenue > 0 ? Math.max(0, (stats.totalProfit / stats.totalRevenue)) * 100 : 0}%`, background: "#34D399" }} />
                </div>
              </div>
            </div>

            <div className="mt-4 p-3 rounded-2xl text-center" style={{ background: "rgba(52,211,153,0.08)", border: "1px solid rgba(52,211,153,0.15)" }}>
              <p className="text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>Profit Margin</p>
              <p className="text-2xl font-extrabold mt-1" style={{ color: "#34D399" }}>
                {stats.totalRevenue > 0 ? `${((stats.totalProfit / stats.totalRevenue) * 100).toFixed(1)}%` : "—"}
              </p>
            </div>
          </div>

          {/* Top glass bought */}
          <div className="rounded-3xl p-5 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
            <h3 className="font-bold text-white text-sm mb-4">🏆 Most Bought Glass</h3>
            {stats.topGlass.length === 0 ? (
              <p className="text-xs" style={{ color: "rgba(255,255,255,0.2)" }}>No data yet</p>
            ) : stats.topGlass.map((g: any, i: number) => (
              <div key={g.description} className="flex items-center gap-3 py-2.5 border-b" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                <span className="text-sm flex-shrink-0">{i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{g.description}</p>
                  <p className="text-xs mt-0.5" style={{ color: "rgba(255,255,255,0.3)" }}>${g.revenue.toFixed(2)} revenue</p>
                </div>
                <span className="text-xs font-bold flex-shrink-0" style={{ color: "#38BDF8" }}>{g.qty} pcs</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
