"use client";
import { useI18n } from "../../lib/i18n";
import { useEffect, useState } from "react";
import Link from "next/link";

const REASON_LABELS: Record<string, string> = {
  defective: "🔧 Defective",
  wrong_item: "❌ Wrong Item",
  customer_changed_mind: "🤔 Changed Mind",
  other: "📝 Other",
};

export default function ReturnsPage() {
  const { t, lang } = useI18n();  const [returns, setReturns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/returns").then(r => r.json()).then(data => { setReturns(data); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const totalRefunded = returns.reduce((s, r) => s + r.refundAmount, 0);

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      <div className="flex items-center justify-between mb-8 section-animate">
        <div>
          <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>{returns.length} returns · ${totalRefunded.toFixed(2)} refunded</p>
          <h1 className="text-2xl font-extrabold text-white">{t("returns_title")}</h1>
        </div>
      </div>

      <div className="rounded-3xl border overflow-hidden" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ background: "rgba(255,255,255,0.03)" }}>
              {["Return #", "Invoice", "Customer", "Items", "Reason", "Refund", "Type", "Date"].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide" style={{ color: "rgba(255,255,255,0.25)" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="text-center py-16" style={{ color: "rgba(255,255,255,0.2)" }}>Loading...</td></tr>
            ) : returns.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-16" style={{ color: "rgba(255,255,255,0.2)" }}>No returns yet</td></tr>
            ) : returns.map(ret => (
              <tr key={ret.id} className="anim-row border-t" style={{ borderColor: "rgba(255,255,255,0.04)" }}>
                <td className="px-4 py-4 font-mono font-bold text-sm" style={{ color: "#FBBF24" }}>{ret.number}</td>
                <td className="px-4 py-4">
                  <Link href={`/dashboard/invoices/${ret.invoiceId}`} className="font-bold text-sm" style={{ color: "#38BDF8" }}>{ret.invoice.number}</Link>
                </td>
                <td className="px-4 py-4 text-white font-medium">{ret.customer.name}</td>
                <td className="px-4 py-4">
                  <span className="px-2 py-1 rounded-lg text-xs font-bold" style={{ background: "rgba(167,139,250,0.15)", color: "#A78BFA" }}>
                    {ret.items.reduce((s: number, i: any) => s + i.quantity, 0)} pcs
                  </span>
                </td>
                <td className="px-4 py-4 text-xs">{REASON_LABELS[ret.reason] || ret.reason}</td>
                <td className="px-4 py-4 font-extrabold" style={{ color: "#F87171" }}>${ret.refundAmount.toFixed(2)}</td>
                <td className="px-4 py-4">
                  <span className="px-2 py-1 rounded-lg text-xs font-bold" style={{
                    background: ret.refundType === "cash" ? "rgba(52,211,153,0.15)" : "rgba(56,189,248,0.15)",
                    color: ret.refundType === "cash" ? "#34D399" : "#38BDF8"
                  }}>
                    {ret.refundType === "cash" ? "💵 Cash" : "💳 Credit"}
                  </span>
                </td>
                <td className="px-4 py-4 text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{new Date(ret.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
