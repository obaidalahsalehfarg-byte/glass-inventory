"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

export default function QuotationDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [q, setQ] = useState<any>(null);
  const [convertModal, setConvertModal] = useState(false);
  const [paidAmount, setPaidAmount] = useState("");
  const [converting, setConverting] = useState(false);
  const [stockError, setStockError] = useState<string[]>([]);

  useEffect(() => { if (id) fetch(`/api/quotations/${id}`).then(r => r.json()).then(setQ).catch(() => {}); }, [id]);

  const updateStatus = async (status: string) => {
    await fetch(`/api/quotations/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    try { const updated = await fetch(`/api/quotations/${id}`).then(r => r.json()); setQ(updated); } catch {}
  };

  const convert = async () => {
    setConverting(true); setStockError([]);
    const res = await fetch(`/api/quotations/${id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paidAmount: parseFloat(paidAmount) || 0 }),
    });
    if (res.ok) {
      try { const inv = await res.json(); router.push(`/dashboard/invoices/${inv.id}`); } catch { router.push("/dashboard/invoices"); }
    } else {
      try { const err = await res.json(); if (err.items) setStockError(err.items); else setStockError([err.error || "Failed"]); } catch { setStockError(["Failed"]); }
      setConverting(false);
    }
  };

  const deleteQuote = async () => {
    if (!confirm("Delete this quotation?")) return;
    await fetch(`/api/quotations/${id}`, { method: "DELETE" });
    router.push("/dashboard/quotations");
  };

  // WhatsApp share
  const shareWhatsApp = () => {
    if (!q) return;
    let msg = `📋 *Quotation ${q.number}*\n📅 ${new Date(q.date).toLocaleDateString()}\n\n`;
    q.items.forEach((item: any, i: number) => { msg += `${i + 1}. ${item.glassItem.description} × ${item.quantity} — $${item.total.toFixed(2)}\n`; });
    msg += `\n💰 *Total: $${q.totalAmount.toFixed(2)}*`;
    if (q.validUntil) msg += `\n⏰ Valid until: ${new Date(q.validUntil).toLocaleDateString()}`;
    const phone = q.customer.phone?.replace(/[^0-9]/g, "") || "";
    window.open(phone ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
  };

  if (!q) return <div className="flex items-center justify-center h-full" style={{ color: "rgba(255,255,255,0.3)" }}>Loading...</div>;

  const canConvert = q.status !== "converted" && q.status !== "rejected";

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      <div className="flex items-center justify-between mb-8 flex-wrap gap-3">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/quotations" className="text-sm px-4 py-2 rounded-xl" style={{ color: "rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.04)" }}>← Back</Link>
          <div>
            <p className="text-sm" style={{ color: "rgba(255,255,255,0.35)" }}>Quotation</p>
            <h1 className="text-2xl font-black" style={{ color: "#A78BFA" }}>{q.number}</h1>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {q.status === "draft" && <button onClick={() => updateStatus("sent")} className="px-4 py-2.5 rounded-2xl text-sm font-bold" style={{ background: "rgba(56,189,248,0.15)", color: "#38BDF8" }}>📤 Mark Sent</button>}
          {(q.status === "sent" || q.status === "draft") && <button onClick={() => updateStatus("accepted")} className="px-4 py-2.5 rounded-2xl text-sm font-bold" style={{ background: "rgba(52,211,153,0.15)", color: "#34D399" }}>✅ Accept</button>}
          {canConvert && <button onClick={() => setConvertModal(true)} className="px-4 py-2.5 rounded-2xl text-sm font-bold text-white" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>🧾 Convert to Invoice</button>}
          <button onClick={shareWhatsApp} className="px-4 py-2.5 rounded-2xl text-sm font-bold text-white" style={{ background: "#25D366" }}>💬 WhatsApp</button>
          {q.status !== "converted" && <button onClick={deleteQuote} className="px-4 py-2.5 rounded-2xl text-sm font-bold" style={{ background: "rgba(248,113,113,0.15)", color: "#F87171" }}>🗑️ Delete</button>}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="rounded-3xl border overflow-hidden" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
            <div className="grid grid-cols-2 gap-6 p-6 border-b" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
              <div>
                <p className="text-xs font-semibold uppercase mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>Customer</p>
                <p className="font-extrabold text-white text-lg">{q.customer.name}</p>
                {q.customer.phone && <p className="text-sm" style={{ color: "rgba(255,255,255,0.4)" }}>📞 {q.customer.phone}</p>}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>Date</p>
                <p className="font-bold text-white">{new Date(q.date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</p>
                {q.validUntil && <p className="text-sm mt-1" style={{ color: new Date(q.validUntil) < new Date() ? "#F87171" : "rgba(255,255,255,0.4)" }}>
                  ⏰ Valid until: {new Date(q.validUntil).toLocaleDateString()}</p>}
                {q.notes && <p className="text-sm mt-2" style={{ color: "rgba(255,255,255,0.4)" }}>📝 {q.notes}</p>}
              </div>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr style={{ background: "rgba(255,255,255,0.03)" }}>
                  {["#", "Part Code", "Description", "Qty", "Price", "Disc%", "Total"].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase" style={{ color: "rgba(255,255,255,0.25)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {q.items.map((item: any, i: number) => (
                  <tr key={item.id} className="border-t" style={{ borderColor: "rgba(255,255,255,0.04)" }}>
                    <td className="px-4 py-3 text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>{i + 1}</td>
                    <td className="px-4 py-3 font-mono text-xs font-bold" style={{ color: "#38BDF8" }}>{item.glassItem.partCode}</td>
                    <td className="px-4 py-3 font-medium text-white">{item.glassItem.description}</td>
                    <td className="px-4 py-3 font-bold text-white text-center">{item.quantity}</td>
                    <td className="px-4 py-3 font-bold" style={{ color: "#A78BFA" }}>${item.salePrice.toFixed(2)}</td>
                    <td className="px-4 py-3 text-center">{item.discountPct > 0 ? <span style={{ color: "#FBBF24" }}>{item.discountPct}%</span> : "—"}</td>
                    <td className="px-4 py-3 font-extrabold" style={{ color: "#34D399" }}>${item.total.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {q.convertedInvoiceId && (
            <div className="mt-4 p-4 rounded-2xl" style={{ background: "rgba(167,139,250,0.08)", border: "1px solid rgba(167,139,250,0.2)" }}>
              <p className="text-sm font-bold" style={{ color: "#A78BFA" }}>🧾 Converted to invoice: <Link href={`/dashboard/invoices/${q.convertedInvoiceId}`} style={{ color: "#38BDF8" }}>View Invoice →</Link></p>
            </div>
          )}
        </div>

        <div>
          <div className="rounded-3xl p-6 border sticky top-6" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
            <h3 className="font-bold text-white mb-4">Summary</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span style={{ color: "rgba(255,255,255,0.4)" }}>Subtotal</span><span className="font-bold text-white">${q.subtotal.toFixed(2)}</span></div>
              {q.discountType && q.discountValue > 0 && (
                <div className="flex justify-between"><span style={{ color: "#FBBF24" }}>Discount ({q.discountType === "percent" ? `${q.discountValue}%` : `$${q.discountValue}`})</span><span className="font-bold" style={{ color: "#FBBF24" }}>-${(q.subtotal - q.totalAmount).toFixed(2)}</span></div>
              )}
              <div className="flex justify-between items-center pt-3 border-t" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
                <span className="font-bold text-white text-lg">Total</span>
                <span className="text-3xl font-extrabold" style={{ color: "#34D399" }}>${q.totalAmount.toFixed(2)}</span>
              </div>
            </div>
            <div className="mt-4">
              <p className="text-xs font-bold uppercase mb-1" style={{ color: "rgba(255,255,255,0.25)" }}>Status</p>
              <span className="text-sm font-bold capitalize" style={{ color: q.status === "converted" ? "#A78BFA" : q.status === "accepted" ? "#34D399" : q.status === "rejected" ? "#F87171" : "#38BDF8" }}>
                {q.status}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Convert modal */}
      {convertModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4" style={{ background: "rgba(0,0,0,0.8)" }}>
          <div className="w-full max-w-sm rounded-3xl p-7 border" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.08)" }}>
            <h2 className="text-xl font-extrabold text-white mb-2">Convert to Invoice</h2>
            <p className="text-sm mb-4" style={{ color: "rgba(255,255,255,0.4)" }}>This will create an invoice for ${q.totalAmount.toFixed(2)} and deduct stock.</p>
            <div className="mb-4">
              <label className="block text-xs font-bold uppercase mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>Paid Now (optional)</label>
              <input type="number" min="0" step="0.01" value={paidAmount} onChange={e => setPaidAmount(e.target.value)} placeholder="0.00"
                className="w-full px-4 py-3 rounded-2xl text-sm text-white font-bold focus:outline-none"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(251,191,36,0.3)" }} />
            </div>
            {stockError.length > 0 && (
              <div className="mb-4 p-3 rounded-2xl" style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)" }}>
                {stockError.map((e, i) => <p key={i} className="text-xs text-red-400">• {e}</p>)}
              </div>
            )}
            <div className="flex gap-3">
              <button onClick={() => setConvertModal(false)} className="flex-1 py-3 rounded-2xl text-sm font-semibold" style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.4)" }}>Cancel</button>
              <button onClick={convert} disabled={converting} className="flex-1 py-3 rounded-2xl text-sm font-bold text-white disabled:opacity-40" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>
                {converting ? "Converting..." : "🧾 Create Invoice"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
