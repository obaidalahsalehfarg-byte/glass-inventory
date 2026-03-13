"use client";
import { useI18n } from "../../lib/i18n";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";

const STATUS_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  draft: { bg: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.5)", label: "📝 Draft" },
  sent: { bg: "rgba(56,189,248,0.15)", color: "#38BDF8", label: "📤 Sent" },
  accepted: { bg: "rgba(52,211,153,0.15)", color: "#34D399", label: "✅ Accepted" },
  rejected: { bg: "rgba(248,113,113,0.15)", color: "#F87171", label: "❌ Rejected" },
  converted: { bg: "rgba(167,139,250,0.15)", color: "#A78BFA", label: "🧾 Converted" },
};

export default function QuotationsPage() {
  const { t, lang } = useI18n();  const [quotations, setQuotations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/quotations").then(r => r.json()).then(data => { setQuotations(data); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      <div className="flex items-center justify-between mb-8 section-animate">
        <div>
          <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>{quotations.length} quotations</p>
          <h1 className="text-2xl font-extrabold text-white">{t("quotations_title")}</h1>
        </div>
        <Link href="/dashboard/quotations/new" className="btn-animated flex items-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-bold text-white" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)", boxShadow: "0 8px 24px rgba(14,165,233,0.2)" }}>
          <Plus className="w-4 h-4" /> New Quote
        </Link>
      </div>

      <div className="rounded-3xl border overflow-hidden" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ background: "rgba(255,255,255,0.03)" }}>
              {["Quote #", "Customer", "Items", "Total", "Status", "Valid Until", "Date", ""].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide" style={{ color: "rgba(255,255,255,0.25)" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="text-center py-16" style={{ color: "rgba(255,255,255,0.2)" }}>Loading...</td></tr>
            ) : quotations.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-20">
                  <p className="text-4xl mb-3">📋</p>
                  <p style={{ color: "rgba(255,255,255,0.2)" }}>No quotations yet</p>
                  <Link href="/dashboard/quotations/new" className="btn-animated inline-block mt-4 px-5 py-2.5 rounded-2xl text-sm font-bold text-white" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)", boxShadow: "0 8px 24px rgba(14,165,233,0.2)" }}>Create First Quote</Link>
                </td>
              </tr>
            ) : quotations.map(q => {
              const st = STATUS_STYLE[q.status] || STATUS_STYLE.draft;
              const expired = q.validUntil && new Date(q.validUntil) < new Date() && q.status !== "converted" && q.status !== "accepted";
              return (
                <tr key={q.id} className="anim-row border-t" style={{ borderColor: "rgba(255,255,255,0.04)" }}>
                  <td className="px-4 py-4"><span className="font-black font-mono text-sm" style={{ color: "#A78BFA" }}>{q.number}</span></td>
                  <td className="px-4 py-4 font-semibold text-white">{q.customer.name}</td>
                  <td className="px-4 py-4"><span className="px-2.5 py-1 rounded-lg text-xs font-bold" style={{ background: "rgba(167,139,250,0.15)", color: "#A78BFA" }}>{q.items.length} items</span></td>
                  <td className="px-4 py-4 font-extrabold" style={{ color: "#34D399" }}>${q.totalAmount.toFixed(2)}</td>
                  <td className="px-4 py-4">
                    <span className="px-2 py-1 rounded-lg text-xs font-bold" style={{ background: st.bg, color: st.color }}>{st.label}</span>
                    {expired && <span className="ml-1 text-xs font-bold" style={{ color: "#F87171" }}>⏰ Expired</span>}
                  </td>
                  <td className="px-4 py-4 text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{q.validUntil ? new Date(q.validUntil).toLocaleDateString() : "—"}</td>
                  <td className="px-4 py-4 text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{new Date(q.date).toLocaleDateString()}</td>
                  <td className="px-4 py-4">
                    <Link href={`/dashboard/quotations/${q.id}`} className="text-xs font-bold px-3 py-1.5 rounded-xl" style={{ background: "rgba(56,189,248,0.1)", color: "#38BDF8" }}>View →</Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
