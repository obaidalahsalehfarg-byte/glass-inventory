"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

export default function PaymentPage() {
  const { id } = useParams();
  const [invoice, setInvoice] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [paid, setPaid] = useState(false);
  const [error, setError] = useState("");
  const [settings, setSettings] = useState<any>({});

  useEffect(() => {
    if (!id) return;
    Promise.all([
      fetch(`/api/invoices/${id}/share`).then(r => r.ok ? r.json() : null),
      fetch("/api/settings").then(r => r.ok ? r.json() : {}).catch(() => ({})),
    ]).then(([inv, s]) => {
      setInvoice(inv);
      setSettings(s || {});
      setLoading(false);
      if (inv && inv.paidAmount >= inv.totalAmount) setPaid(true);
    }).catch(() => setLoading(false));
  }, [id]);

  const sym = settings?.currency === "JOD" ? "JD" : settings?.currency === "EUR" ? "€" : "$";
  const remaining = invoice ? invoice.totalAmount - (invoice.paidAmount || 0) : 0;

  const handlePay = async () => {
    setPaying(true);
    setError("");
    try {
      const res = await fetch(`/api/pay/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: remaining }),
      });
      let data: any = {};
      try { data = await res.json(); } catch {}
      if (res.ok) {
        setPaid(true);
      } else {
        setError(data?.error || "Payment failed");
      }
    } catch {
      setError("Something went wrong");
    }
    setPaying(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#0A0F1E" }}>
        <div className="text-center">
          <div className="w-10 h-10 border-3 border-t-blue-400 border-white/10 rounded-full animate-spin mx-auto mb-4" />
          <p style={{ color: "rgba(255,255,255,0.4)" }}>Loading invoice...</p>
        </div>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#0A0F1E" }}>
        <div className="text-center">
          <p className="text-5xl mb-4">📄</p>
          <p className="text-xl font-bold text-white">Invoice not found</p>
          <p className="text-sm mt-2" style={{ color: "rgba(255,255,255,0.4)" }}>This link may be invalid or expired</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-8 px-4" style={{ background: "#0A0F1E" }}>
      <div className="max-w-md mx-auto">
        {/* Company header */}
        <div className="text-center mb-6">
          <h1 className="text-xl font-extrabold text-white">{settings?.companyName || "Glass Inventory"}</h1>
          {settings?.companyPhone && <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.4)" }}>{settings.companyPhone}</p>}
        </div>

        {/* Invoice card */}
        <div className="rounded-3xl overflow-hidden" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
          {/* Accent bar */}
          <div className="h-1" style={{ background: "linear-gradient(90deg, #0EA5E9, #6366F1)" }} />

          <div className="p-6">
            {/* Invoice number & date */}
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "rgba(255,255,255,0.3)" }}>Invoice</p>
                <p className="text-lg font-extrabold" style={{ color: "#0EA5E9" }}>{invoice.number}</p>
              </div>
              <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>
                {new Date(invoice.date).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
              </p>
            </div>

            {/* Customer */}
            <div className="rounded-xl px-4 py-3 mb-5" style={{ background: "rgba(255,255,255,0.03)" }}>
              <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>Bill to</p>
              <p className="text-sm font-bold text-white">{invoice.customer?.name}</p>
            </div>

            {/* Items */}
            <div className="space-y-2 mb-5">
              {invoice.items?.map((item: any, i: number) => (
                <div key={i} className="flex justify-between items-center text-sm py-2 border-b" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-medium truncate">{item.glassItem?.description || item.description}</p>
                    <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>
                      {item.quantity} × {sym}{item.salePrice?.toFixed(2)}
                    </p>
                  </div>
                  <p className="font-bold text-white ml-3">{sym}{item.total?.toFixed(2)}</p>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="rounded-xl p-4 mb-5" style={{ background: "rgba(15,23,42,0.8)" }}>
              <div className="flex justify-between text-sm mb-2">
                <span style={{ color: "rgba(255,255,255,0.4)" }}>Subtotal</span>
                <span className="text-white">{sym}{(invoice.subtotal || invoice.totalAmount).toFixed(2)}</span>
              </div>
              {invoice.paidAmount > 0 && invoice.paidAmount < invoice.totalAmount && (
                <div className="flex justify-between text-sm mb-2">
                  <span style={{ color: "rgba(255,255,255,0.4)" }}>Paid</span>
                  <span style={{ color: "#34D399" }}>-{sym}{invoice.paidAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
                <span className="font-bold text-white">{paid ? "Total" : "Amount Due"}</span>
                <span className="text-xl font-extrabold" style={{ color: paid ? "#34D399" : "#0EA5E9" }}>
                  {sym}{paid ? invoice.totalAmount.toFixed(2) : remaining.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Payment status / button */}
            {paid ? (
              <div className="rounded-xl p-5 text-center" style={{ background: "rgba(52,211,153,0.08)", border: "1px solid rgba(52,211,153,0.2)" }}>
                <p className="text-4xl mb-2">✅</p>
                <p className="text-lg font-extrabold" style={{ color: "#34D399" }}>Payment Complete!</p>
                <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.4)" }}>
                  Thank you. Your PDF receipt has been sent via WhatsApp.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {error && (
                  <div className="rounded-xl px-4 py-3" style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)" }}>
                    <p className="text-xs font-bold" style={{ color: "#F87171" }}>❌ {error}</p>
                  </div>
                )}
                <button onClick={handlePay} disabled={paying}
                  className="w-full py-4 rounded-xl font-bold text-white text-lg flex items-center justify-center gap-3 transition-all active:scale-[0.98] disabled:opacity-50"
                  style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)", boxShadow: "0 4px 20px rgba(14,165,233,0.3)" }}>
                  {paying ? "⏳ Processing..." : `💳 Pay ${sym}${remaining.toFixed(2)}`}
                </button>
                <p className="text-[10px] text-center" style={{ color: "rgba(255,255,255,0.2)" }}>
                  Secure payment • Invoice {invoice.number}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-[10px] mt-6" style={{ color: "rgba(255,255,255,0.15)" }}>
          Powered by {settings?.companyName || "Glass Inventory"}
        </p>
      </div>
    </div>
  );
}
