"use client";
import { useEffect, useState, useRef } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import * as XLSX from "xlsx";
import { FileText } from "lucide-react";
import { useI18n } from "../../../lib/i18n";
import { generateInvoicePDF } from "@/lib/invoice-pdf";

export default function InvoiceDetailPage() {
  const { t, lang } = useI18n();
  const { id } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [invoice, setInvoice] = useState<any>(null);
  const [payModal, setPayModal] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payNote, setPayNote] = useState("");
  const [paying, setPaying] = useState(false);
  const [returnModal, setReturnModal] = useState(false);
  const [returnItems, setReturnItems] = useState<any[]>([]);
  const [returnReason, setReturnReason] = useState("defective");
  const [returnRefundType, setReturnRefundType] = useState("cash");
  const [returnNotes, setReturnNotes] = useState("");
  const [returning, setReturning] = useState(false);
  const [deleteModal, setDeleteModal] = useState(false);
  const [waModal, setWaModal] = useState(false);
  const [waStatus, setWaStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [waError, setWaError] = useState("");
  const [settings, setSettings] = useState<any>(null);
  const [waToast, setWaToast] = useState<string | null>(null);
  const waSentRef = useRef(false);

  async function load() {
    if (id) fetch(`/api/invoices/${id}`).then(r => r.json()).then(setInvoice);
  }

  useEffect(() => { load(); fetch("/api/settings").then(r => r.json()).then(setSettings).catch(() => {}); }, [id]);

  // Auto-send WhatsApp after invoice creation
  useEffect(() => {
    const waAction = searchParams.get("wa");
    if (!waAction || !id || waSentRef.current) return;
    waSentRef.current = true;

    router.replace(`/dashboard/invoices/${id}`, { scroll: false });

    const mode = waAction === "pdf" ? "pdf" : "credit";
    const label = mode === "pdf" ? "PDF receipt" : "payment request";

    setWaToast(`⏳ Sending ${label}...`);
    fetch("/api/whatsapp/send-invoice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ invoiceId: id, mode }),
    })
      .then(r => r.json())
      .then(data => {
        setWaToast(data.success ? `✅ ${label.charAt(0).toUpperCase() + label.slice(1)} sent via WhatsApp` : "⚠️ " + (data.error || "Failed"));
        setTimeout(() => setWaToast(null), 2000);
      })
      .catch(() => { setWaToast("⚠️ WhatsApp not connected"); setTimeout(() => setWaToast(null), 2000); });
  }, []);

  async function addPayment() {
    if (!payAmount) return;
    setPaying(true);
    const res = await fetch(`/api/invoices/${id}/payment`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: parseFloat(payAmount), note: payNote }),
    });
    if (res.ok) { setPayModal(false); setPayAmount(""); setPayNote(""); load(); }
    else { try { const e = await res.json(); alert(e.error); } catch { alert("Payment failed"); } }
    setPaying(false);
  }

  async function deleteInvoice() {
    const res = await fetch(`/api/invoices/${id}`, { method: "DELETE" });
    if (res.ok) router.push("/dashboard/invoices");
    else { try { const e = await res.json(); alert(e.error); } catch { alert("Delete failed"); } }
  }

  async function createReturn() {
    if (returnItems.filter(i => i.quantity > 0).length === 0) return;
    setReturning(true);
    const res = await fetch("/api/returns", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        invoiceId: id,
        reason: returnReason,
        refundType: returnRefundType,
        notes: returnNotes,
        items: returnItems.filter(i => i.quantity > 0).map(i => ({
          glassItemId: i.glassItemId, quantity: i.quantity, refundPrice: i.refundPrice,
        })),
      }),
    });
    if (res.ok) { setReturnModal(false); load(); }
    else { try { const e = await res.json(); alert(e.error || "Return failed"); } catch { alert("Return failed"); } }
    setReturning(false);
  }

  // Build WhatsApp invoice message
  const buildWaMessage = () => {
    if (!invoice) return "";
    const sym = settings?.currency === "JOD" ? "JD" : "$";
    const remaining = invoice.totalAmount - invoice.paidAmount;
    let msg = `🧾 *${t("invoice")} ${invoice.number}*\n`;
    msg += `📅 ${new Date(invoice.date).toLocaleDateString()}\n`;
    msg += `👤 ${invoice.customer.name}\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;
    invoice.items.forEach((item: any, i: number) => {
      msg += `${i + 1}. ${item.glassItem.description}\n`;
      msg += `   ${item.glassItem.partCode} × ${item.quantity} — ${sym}${item.total.toFixed(2)}\n\n`;
    });
    msg += `━━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `💰 *${t("total")}: ${sym}${invoice.totalAmount.toFixed(2)}*\n`;
    if (remaining > 0) {
      msg += `✅ ${t("paid_status")}: ${sym}${invoice.paidAmount.toFixed(2)}\n`;
      msg += `⏳ *${t("remaining_balance")}: ${sym}${remaining.toFixed(2)}*\n`;
    } else {
      msg += `✅ *${t("fully_paid")}*\n`;
    }
    if (invoice.notes) msg += `\n📝 ${invoice.notes}\n`;
    msg += `\n${settings?.companyName || "Glass Inventory"} 🪟`;
    return msg;
  };

  // Send payment link via WhatsApp
  const sendPaymentLink = async () => {
    if (!invoice?.customer?.phone) return;
    setWaToast("⏳ Sending payment link...");
    try {
      const res = await fetch("/api/whatsapp/send-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId: invoice.id, mode: "payment-link" }),
      });
      const data = await res.json();
      setWaToast(data.success ? "✅ Payment link sent via WhatsApp" : "⚠️ " + (data.error || "Failed"));
    } catch {
      setWaToast("⚠️ WhatsApp not connected");
    }
    setTimeout(() => setWaToast(null), 2000);
  };

  // Send PDF via WhatsApp (server generates PDF + sends directly)
  const sendPdfViaWa = async () => {
    if (!invoice?.customer?.phone) return;
    setWaStatus("sending");
    setWaError("");
    try {
      const res = await fetch("/api/whatsapp/send-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId: invoice.id, mode: "pdf" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWaError(data.error || "Failed to send");
        setWaStatus("error");
      } else {
        setWaStatus("sent");
      }
    } catch (e: any) {
      setWaError(e.message);
      setWaStatus("error");
    }
  };

  // Send text summary via WhatsApp
  const sendTextViaWa = async () => {
    if (!invoice?.customer?.phone) return;
    setWaStatus("sending");
    setWaError("");
    try {
      const res = await fetch("/api/whatsapp/send-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId: invoice.id, mode: "text" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWaError(data.error || "Failed to send");
        setWaStatus("error");
      } else {
        setWaStatus("sent");
      }
    } catch (e: any) {
      setWaError(e.message);
      setWaStatus("error");
    }
  };

  // Download PDF locally
  const downloadPdf = () => {
    if (!invoice) return;
    const doc = generateInvoicePDF({ invoice, settings });
    doc.save(`${invoice.number}.pdf`);
  };

  // Fallback: open wa.me link
  const shareWhatsAppLink = () => {
    if (!invoice) return;
    const msg = buildWaMessage();
    const phone = invoice.customer.phone?.replace(/[^0-9]/g, "") || "";
    const waUrl = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, "_blank");
  };

  const openWaModal = () => {
    setWaStatus("idle");
    setWaError("");
    setWaModal(true);
  };

  const copyShareLink = () => {
    const url = `${window.location.origin}/invoice/${invoice?.id}`;
    navigator.clipboard.writeText(url);
    alert("Share link copied!");
  };

  const exportExcel = () => {
    if (!invoice) return;
    const rows = [
      ["INVOICE", "", "", "", "", ""],
      ["Invoice #:", invoice.number, "", "Date:", new Date(invoice.date).toLocaleDateString(), ""],
      ["Customer:", invoice.customer.name, "", "Phone:", invoice.customer.phone || "", ""],
      ["", "", "", "", "", ""],
      ["#", "Part Code", "Description", "Color", "Qty", "Unit Price ($)", "Total ($)"],
      ...invoice.items.map((item: any, i: number) => [
        i + 1, item.glassItem.partCode, item.glassItem.description, item.glassItem.color || "", item.quantity, item.salePrice.toFixed(2), item.total.toFixed(2),
      ]),
      ["", "", "", "", "", "", ""],
      ["", "", "", "", "", "TOTAL:", `$${invoice.totalAmount.toFixed(2)}`],
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = [{ wch: 5 }, { wch: 18 }, { wch: 35 }, { wch: 10 }, { wch: 6 }, { wch: 15 }, { wch: 12 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Invoice");
    XLSX.writeFile(wb, `${invoice.number}.xlsx`);
  };

  if (!invoice) return (
    <div className="flex items-center justify-center h-full">
      <div className="text-center">
        <div className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center float-animation" style={{ background: "rgba(14,165,233,0.1)" }}>
          <FileText className="w-8 h-8" style={{ color: "#38BDF8" }} />
        </div>
        <div className="w-32 h-3 skeleton mx-auto mb-2" />
        <div className="w-24 h-3 skeleton mx-auto" />
      </div>
    </div>
  );

  const paid = invoice.paidAmount || 0;
  const remaining = invoice.totalAmount - paid;
  const isFullyPaid = remaining <= 0;

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      {/* WhatsApp auto-send toast */}
      {waToast && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-2xl shadow-2xl animate-in"
          style={{ background: "rgba(37,211,102,0.15)", border: "1px solid rgba(37,211,102,0.3)", backdropFilter: "blur(12px)" }}>
          <span className="text-lg">✅</span>
          <p className="text-sm font-bold" style={{ color: "#25D366" }}>{waToast}</p>
          <button onClick={() => setWaToast(null)} className="ml-2 text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>✕</button>
        </div>
      )}
      {/* Header */}
      <div className="flex items-center justify-between mb-8 flex-wrap gap-3 section-animate">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/invoices" className="btn-animated text-sm px-4 py-2 rounded-xl" style={{ color: "rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.04)" }}>← Back</Link>
          <div>
            <p className="text-sm" style={{ color: "rgba(255,255,255,0.35)" }}>Invoice</p>
            <h1 className="text-2xl font-black" style={{ color: "#38BDF8", textShadow: "0 0 30px rgba(56,189,248,0.2)" }}>{invoice.number}</h1>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={openWaModal} className="btn-animated px-4 py-2.5 rounded-2xl text-sm font-bold text-white" style={{ background: "#25D366", boxShadow: "0 4px 15px rgba(37,211,102,0.2)" }}>
            💬 WhatsApp
          </button>
          {invoice.paidAmount < invoice.totalAmount && invoice.customer?.phone && (
            <button onClick={sendPaymentLink} className="btn-animated px-4 py-2.5 rounded-2xl text-sm font-bold text-white" style={{ background: "linear-gradient(135deg, #16A34A, #22C55E)", boxShadow: "0 4px 15px rgba(34,197,94,0.2)" }}>
              💚 Send Wish Money Link
            </button>
          )}
          <button onClick={copyShareLink} className="btn-animated px-4 py-2.5 rounded-2xl text-sm font-bold" style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.5)" }}>
            📋 Copy Link
          </button>
          <a href={`/dashboard/invoices/${invoice.id}/print`} target="_blank" className="btn-animated px-4 py-2.5 rounded-2xl text-sm font-bold text-white" style={{ background: "linear-gradient(135deg, #1a1a2e, #374151)" }}>
            🖨️ Print
          </a>
          <button onClick={exportExcel} className="btn-animated px-4 py-2.5 rounded-2xl text-sm font-bold text-white" style={{ background: "linear-gradient(135deg, #059669, #34D399)", boxShadow: "0 4px 15px rgba(52,211,153,0.2)" }}>
            📥 Excel
          </button>
          <button onClick={() => { setReturnItems(invoice.items.map((i: any) => ({ glassItemId: i.glassItemId, description: i.glassItem.description, maxQty: i.quantity, quantity: 0, refundPrice: i.salePrice }))); setReturnModal(true); }}
            className="btn-animated px-4 py-2.5 rounded-2xl text-sm font-bold" style={{ background: "rgba(251,191,36,0.15)", color: "#FBBF24" }}>
            ↩️ Return
          </button>
          <button onClick={() => setDeleteModal(true)} className="btn-animated px-4 py-2.5 rounded-2xl text-sm font-bold" style={{ background: "rgba(248,113,113,0.15)", color: "#F87171" }}>
            🗑️ Cancel
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          {/* Invoice card */}
          <div className="anim-card rounded-3xl border overflow-hidden mb-6" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)", animationDelay: "100ms" }}>
            <div className="grid grid-cols-2 gap-6 p-6 border-b" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>Customer</p>
                <p className="font-extrabold text-white text-lg">{invoice.customer.name}</p>
                {invoice.customer.phone && <p className="text-sm mt-1" style={{ color: "rgba(255,255,255,0.4)" }}>📞 {invoice.customer.phone}</p>}
                {invoice.customer.address && <p className="text-sm" style={{ color: "rgba(255,255,255,0.35)" }}>📍 {invoice.customer.address}</p>}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>Date</p>
                <p className="font-bold text-white">{new Date(invoice.date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</p>
                {invoice.notes && <p className="text-sm mt-3" style={{ color: "rgba(255,255,255,0.4)" }}>📝 {invoice.notes}</p>}
              </div>
            </div>

            <table className="w-full text-sm">
              <thead>
                <tr style={{ background: "rgba(255,255,255,0.03)" }}>
                  {["#", "Part Code", "Description", "Color", "Qty", "Unit Price", "Total"].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide" style={{ color: "rgba(255,255,255,0.25)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {invoice.items.map((item: any, i: number) => (
                  <tr key={item.id} className="anim-row border-t" style={{ borderColor: "rgba(255,255,255,0.04)" }}>
                    <td className="px-4 py-3 text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>{i + 1}</td>
                    <td className="px-4 py-3 font-mono text-xs font-bold" style={{ color: "#38BDF8" }}>{item.glassItem.partCode}</td>
                    <td className="px-4 py-3 font-medium text-white">{item.glassItem.description}</td>
                    <td className="px-4 py-3 text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>{item.glassItem.color || "—"}</td>
                    <td className="px-4 py-3 font-bold text-white text-center">{item.quantity}</td>
                    <td className="px-4 py-3 font-bold" style={{ color: "#A78BFA" }}>${item.salePrice.toFixed(2)}</td>
                    <td className="px-4 py-3 font-extrabold" style={{ color: "#34D399" }}>${item.total.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Returns on this invoice */}
          {invoice.returns?.length > 0 && (
            <div className="rounded-3xl border overflow-hidden mb-6" style={{ background: "rgba(251,191,36,0.03)", borderColor: "rgba(251,191,36,0.15)" }}>
              <div className="px-6 py-4 border-b" style={{ borderColor: "rgba(251,191,36,0.1)" }}>
                <h2 className="font-bold text-white">↩️ Returns</h2>
              </div>
              {invoice.returns.map((ret: any) => (
                <div key={ret.id} className="px-6 py-4 border-b" style={{ borderColor: "rgba(255,255,255,0.04)" }}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-sm font-bold" style={{ color: "#FBBF24" }}>{ret.number}</span>
                    <span className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>{new Date(ret.createdAt).toLocaleDateString()}</span>
                  </div>
                  <p className="text-xs mb-1" style={{ color: "rgba(255,255,255,0.4)" }}>Reason: {ret.reason} · Refund: {ret.refundType}</p>
                  {ret.items.map((ri: any) => (
                    <p key={ri.id} className="text-xs" style={{ color: "rgba(255,255,255,0.5)" }}>
                      • {ri.glassItem.description} × {ri.quantity} — ${(ri.refundPrice * ri.quantity).toFixed(2)}
                    </p>
                  ))}
                  <p className="text-sm font-bold mt-2" style={{ color: "#F87171" }}>Refund: ${ret.refundAmount.toFixed(2)}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div>
          <div className="anim-card rounded-3xl p-6 border sticky top-6" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)", animationDelay: "200ms" }}>
            <h3 className="font-bold text-white mb-5">{t("invoice_total")}</h3>
            <div className="space-y-3 mb-5">
              {invoice.items.map((item: any) => (
                <div key={item.id} className="flex justify-between text-sm">
                  <span className="truncate flex-1 mr-2" style={{ color: "rgba(255,255,255,0.5)" }}>
                    {item.glassItem.description}
                    <span className="text-xs ml-1" style={{ color: "rgba(255,255,255,0.2)" }}>×{item.quantity}</span>
                  </span>
                  <span className="font-bold flex-shrink-0" style={{ color: "#34D399" }}>${item.total.toFixed(2)}</span>
                </div>
              ))}
            </div>
            <div className="border-t pt-4" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
              <div className="flex justify-between items-center">
                <span className="font-bold text-white">TOTAL</span>
                <span className="text-3xl font-extrabold" style={{ color: "#34D399" }}>${invoice.totalAmount.toFixed(2)}</span>
              </div>

            </div>

            {/* Payment Status — Big & Clear */}
            <div className="mt-4 rounded-2xl p-5 border" style={{ background: isFullyPaid ? "rgba(52,211,153,0.06)" : "rgba(248,113,113,0.04)", borderColor: isFullyPaid ? "rgba(52,211,153,0.2)" : "rgba(248,113,113,0.2)" }}>
              <div className="flex justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wide" style={{ color: "rgba(255,255,255,0.4)" }}>{t("payment_status")}</span>
                <span className="text-xs font-extrabold px-2 py-0.5 rounded-full" style={{ background: isFullyPaid ? "rgba(52,211,153,0.15)" : paid > 0 ? "rgba(251,191,36,0.15)" : "rgba(248,113,113,0.15)", color: isFullyPaid ? "#34D399" : paid > 0 ? "#FBBF24" : "#F87171" }}>
                  {isFullyPaid ? t("paid_status") : paid > 0 ? t("partial") : t("unpaid")}
                </span>
              </div>

              {/* Big remaining display */}
              {!isFullyPaid && (
                <div className="rounded-xl p-4 mb-3 text-center" style={{ background: "rgba(248,113,113,0.08)", border: "1px dashed rgba(248,113,113,0.3)" }}>
                  <p className="text-xs font-bold uppercase tracking-wide mb-1" style={{ color: "#F87171" }}>{t("still_needs_to_pay")}</p>
                  <p className="text-4xl font-black" style={{ color: "#F87171" }}>${remaining.toFixed(2)}</p>
                  <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.35)" }}>
                    out of ${invoice.totalAmount.toFixed(2)} total
                  </p>
                </div>
              )}
              {isFullyPaid && (
                <div className="rounded-xl p-4 mb-3 text-center" style={{ background: "rgba(52,211,153,0.08)", border: "1px dashed rgba(52,211,153,0.3)" }}>
                  <p className="text-4xl font-black" style={{ color: "#34D399" }}>✅</p>
                  <p className="text-sm font-bold mt-1" style={{ color: "#34D399" }}>Fully Paid — ${paid.toFixed(2)}</p>
                </div>
              )}

              <div className="space-y-1.5 text-sm mb-3">
                <div className="flex justify-between">
                  <span style={{ color: "rgba(255,255,255,0.4)" }}>{t("invoice_total")}</span>
                  <span className="font-bold text-white">${invoice.totalAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: "rgba(255,255,255,0.4)" }}>{t("amount_paid")}</span>
                  <span className="font-bold" style={{ color: "#34D399" }}>${paid.toFixed(2)}</span>
                </div>
                {!isFullyPaid && (
                  <div className="flex justify-between pt-1 border-t" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                    <span className="font-bold" style={{ color: "#F87171" }}>{t("remaining_balance")}</span>
                    <span className="font-extrabold text-lg" style={{ color: "#F87171" }}>${remaining.toFixed(2)}</span>
                  </div>
                )}
              </div>
              {/* Progress bar */}
              <div className="h-3 rounded-full mb-3 overflow-hidden" style={{ background: "rgba(255,255,255,0.08)" }}>
                <div className="h-3 rounded-full progress-animated" style={{ width: `${Math.min(100, (paid / invoice.totalAmount) * 100)}%`, background: isFullyPaid ? "#34D399" : paid > 0 ? "linear-gradient(90deg, #34D399, #FBBF24)" : "#F87171", boxShadow: isFullyPaid ? "0 0 10px rgba(52,211,153,0.4)" : "0 0 10px rgba(251,191,36,0.3)" }} />
              </div>
              <p className="text-xs text-center font-bold mb-3" style={{ color: "rgba(255,255,255,0.3)" }}>
                {Math.min(100, (paid / invoice.totalAmount) * 100).toFixed(0)}% paid
              </p>
              {!isFullyPaid && (
                <button onClick={() => { setPayAmount(remaining.toFixed(2)); setPayModal(true); }}
                  className="w-full py-2.5 rounded-xl text-sm font-bold transition"
                  style={{ background: "rgba(251,191,36,0.2)", color: "#FBBF24", border: "1px solid rgba(251,191,36,0.3)" }}>
                  💵 Add Payment
                </button>
              )}
              {invoice.payments?.length > 0 && (
                <div className="mt-3 space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "rgba(255,255,255,0.25)" }}>{t("payment_history")}</p>
                  {invoice.payments.map((p: any) => (
                    <div key={p.id} className="flex justify-between text-xs">
                      <span style={{ color: "rgba(255,255,255,0.35)" }}>{new Date(p.createdAt).toLocaleDateString()} {p.note ? `· ${p.note}` : ""}</span>
                      <span className="font-bold" style={{ color: "#34D399" }}>+${p.amount.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Pay modal */}
      {payModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 modal-overlay" style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }}>
          <div className="w-full max-w-sm rounded-3xl p-7 border modal-content" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.08)" }}>
            <h2 className="text-xl font-extrabold text-white mb-1">Add Payment</h2>
            <p className="text-sm mb-5" style={{ color: "rgba(255,255,255,0.4)" }}>Remaining: <span className="font-bold text-red-400">${remaining.toFixed(2)}</span></p>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>Amount ($)</label>
                <input type="number" value={payAmount} onChange={e => setPayAmount(e.target.value)} step="0.01" min="0"
                  className="w-full px-4 py-3 rounded-2xl text-lg text-white font-bold focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(251,191,36,0.3)" }} />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>Note</label>
                <input type="text" value={payNote} onChange={e => setPayNote(e.target.value)} placeholder="Cash, Transfer..."
                  className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
              </div>
              <div className="flex gap-3">
                <button onClick={() => setPayModal(false)} className="flex-1 py-3 rounded-2xl text-sm font-semibold" style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.4)" }}>Cancel</button>
                <button onClick={addPayment} disabled={paying || !payAmount} className="flex-1 py-3 rounded-2xl text-sm font-bold text-white disabled:opacity-40" style={{ background: "linear-gradient(135deg, #FBBF24, #F59E0B)" }}>
                  {paying ? "Saving..." : "Confirm"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Return modal */}
      {returnModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 modal-overlay" style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }}>
          <div className="w-full max-w-lg rounded-3xl p-7 border max-h-[90vh] overflow-y-auto modal-content" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.08)" }}>
            <h2 className="text-xl font-extrabold text-white mb-1">↩️ Create Return</h2>
            <p className="text-sm mb-5" style={{ color: "rgba(255,255,255,0.4)" }}>Select items to return from {invoice.number}</p>

            <div className="space-y-3 mb-5">
              {returnItems.map((item, i) => (
                <div key={item.glassItemId} className="rounded-2xl p-4 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
                  <p className="text-sm font-bold text-white mb-2">{item.description}</p>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>Return Qty (max {item.maxQty})</label>
                      <input type="number" min="0" max={item.maxQty} value={item.quantity}
                        onChange={e => { const arr = [...returnItems]; arr[i].quantity = Math.min(parseInt(e.target.value) || 0, item.maxQty); setReturnItems(arr); }}
                        className="w-full px-3 py-2 rounded-xl text-sm text-white text-center font-bold focus:outline-none"
                        style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
                    </div>
                    <div>
                      <label className="block text-xs mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>Refund Price</label>
                      <input type="number" step="0.01" value={item.refundPrice}
                        onChange={e => { const arr = [...returnItems]; arr[i].refundPrice = parseFloat(e.target.value) || 0; setReturnItems(arr); }}
                        className="w-full px-3 py-2 rounded-xl text-sm text-white font-bold focus:outline-none"
                        style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
                    </div>
                    <div>
                      <label className="block text-xs mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>Subtotal</label>
                      <div className="px-3 py-2 rounded-xl text-sm font-bold" style={{ background: "rgba(248,113,113,0.08)", color: "#F87171" }}>
                        ${(item.refundPrice * item.quantity).toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3 mb-5">
              <div>
                <label className="block text-xs font-bold uppercase mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Reason</label>
                <select value={returnReason} onChange={e => setReturnReason(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}>
                  <option value="defective" style={{ background: "#0A0F1E" }}>Defective</option>
                  <option value="wrong_item" style={{ background: "#0A0F1E" }}>Wrong Item</option>
                  <option value="customer_changed_mind" style={{ background: "#0A0F1E" }}>Customer Changed Mind</option>
                  <option value="other" style={{ background: "#0A0F1E" }}>Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Refund Type</label>
                <div className="flex gap-2">
                  {["cash", "credit"].map(t => (
                    <button key={t} onClick={() => setReturnRefundType(t)}
                      className="flex-1 py-2 rounded-xl text-sm font-bold"
                      style={returnRefundType === t ? { background: "rgba(14,165,233,0.2)", color: "#38BDF8", border: "1px solid rgba(14,165,233,0.3)" } : { background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.4)" }}>
                      {t === "cash" ? "💵 Cash Refund" : "💳 Store Credit"}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Notes</label>
                <input type="text" value={returnNotes} onChange={e => setReturnNotes(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
              </div>
            </div>

            <div className="rounded-2xl p-3 mb-4 text-center" style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)" }}>
              <p className="text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>Total Refund</p>
              <p className="text-2xl font-extrabold" style={{ color: "#F87171" }}>${returnItems.reduce((s, i) => s + i.refundPrice * i.quantity, 0).toFixed(2)}</p>
            </div>

            <div className="flex gap-3">
              <button onClick={() => setReturnModal(false)} className="flex-1 py-3 rounded-2xl text-sm font-semibold" style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.4)" }}>Cancel</button>
              <button onClick={createReturn} disabled={returning || returnItems.every(i => i.quantity === 0)}
                className="flex-1 py-3 rounded-2xl text-sm font-bold text-white disabled:opacity-40"
                style={{ background: "#EF4444" }}>
                {returning ? "Processing..." : "Confirm Return"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete modal */}
      {deleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 modal-overlay" style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }}>
          <div className="w-full max-w-sm rounded-3xl p-8 border modal-content" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.08)" }}>
            <h2 className="text-xl font-extrabold text-white mb-2">Cancel Invoice?</h2>
            <p className="text-sm mb-6" style={{ color: "rgba(255,255,255,0.4)" }}>This will cancel {invoice.number} and restore all stock. This action cannot be undone.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteModal(false)} className="flex-1 py-3 rounded-2xl text-sm font-semibold" style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.4)" }}>Keep</button>
              <button onClick={deleteInvoice} className="flex-1 py-3 rounded-2xl text-sm font-bold text-white" style={{ background: "#EF4444" }}>Cancel Invoice</button>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Send Modal */}
      {waModal && invoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 modal-overlay" style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }}>
          <div className="w-full max-w-lg rounded-3xl border modal-content overflow-hidden" style={{ background: "#0A0F1E", borderColor: "rgba(37,211,102,0.2)" }}>
            {/* Header */}
            <div className="px-7 py-5 border-b" style={{ borderColor: "rgba(255,255,255,0.06)", background: "linear-gradient(135deg, rgba(37,211,102,0.08), rgba(37,211,102,0.02))" }}>
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                💬 Send Invoice via WhatsApp
              </h2>
              <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.4)" }}>
                Send {invoice.number} to {invoice.customer.name}
              </p>
            </div>

            <div className="p-7 space-y-5">
              {/* Customer info card */}
              <div className="rounded-2xl p-4" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "rgba(255,255,255,0.3)" }}>Sending to</p>
                    <p className="text-white font-bold mt-1">{invoice.customer.name}</p>
                    {invoice.customer.phone ? (
                      <p className="text-sm mt-0.5" style={{ color: "#25D366" }}>📞 {invoice.customer.phone}</p>
                    ) : (
                      <p className="text-sm mt-0.5" style={{ color: "#F87171" }}>⚠️ No phone number</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-black" style={{ color: "#25D366" }}>
                      {(settings?.currency === "JOD" ? "JD" : "$")}{invoice.totalAmount.toFixed(2)}
                    </p>
                    <p className="text-[10px] mt-1" style={{ color: "rgba(255,255,255,0.3)" }}>{invoice.items.length} items</p>
                  </div>
                </div>
              </div>

              {/* Status messages */}
              {waStatus === "sent" && (
                <div className="rounded-2xl p-5 text-center" style={{ background: "rgba(52,211,153,0.08)", border: "1px solid rgba(52,211,153,0.2)" }}>
                  <p className="text-4xl mb-2">✅</p>
                  <p className="font-bold text-lg" style={{ color: "#34D399" }}>Invoice Sent!</p>
                  <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.4)" }}>
                    PDF delivered to {invoice.customer.phone} via WhatsApp
                  </p>
                </div>
              )}

              {waStatus === "error" && (
                <div className="rounded-2xl p-4" style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)" }}>
                  <p className="text-sm font-bold" style={{ color: "#F87171" }}>❌ {waError}</p>
                  <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.4)" }}>Make sure WhatsApp is connected in Settings</p>
                </div>
              )}

              {/* Actions */}
              {waStatus !== "sent" && (
                <div className="space-y-3">
                  {/* Primary: Send PDF directly */}
                  {invoice.customer.phone && (
                    <button onClick={sendPdfViaWa} disabled={waStatus === "sending"}
                      className="btn-animated w-full py-4 rounded-2xl font-bold text-white flex items-center justify-center gap-3 disabled:opacity-50"
                      style={{ background: "#25D366", boxShadow: "0 4px 20px rgba(37,211,102,0.3)" }}>
                      {waStatus === "sending" ? "⏳ Generating & Sending..." : "📄 Send PDF via WhatsApp"}
                    </button>
                  )}

                  {/* Secondary: Send text */}
                  {invoice.customer.phone && (
                    <button onClick={sendTextViaWa} disabled={waStatus === "sending"}
                      className="btn-animated w-full py-3 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                      style={{ background: "rgba(37,211,102,0.08)", color: "#25D366", border: "1px solid rgba(37,211,102,0.15)" }}>
                      {waStatus === "sending" ? "⏳ Sending..." : "💬 Send as Text Message"}
                    </button>
                  )}

                  {/* Divider */}
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-px" style={{ background: "rgba(255,255,255,0.06)" }} />
                    <span className="text-[10px] uppercase tracking-wide" style={{ color: "rgba(255,255,255,0.15)" }}>or</span>
                    <div className="flex-1 h-px" style={{ background: "rgba(255,255,255,0.06)" }} />
                  </div>

                  {/* Extra options */}
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={downloadPdf}
                      className="btn-animated py-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5"
                      style={{ background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.5)" }}>
                      📥 Download PDF
                    </button>
                    <button onClick={() => { navigator.clipboard.writeText(buildWaMessage()); }}
                      className="btn-animated py-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5"
                      style={{ background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.5)" }}>
                      📋 Copy Text
                    </button>
                  </div>
                </div>
              )}

              {/* Close */}
              <button onClick={() => setWaModal(false)}
                className="w-full py-3 rounded-2xl text-sm font-semibold"
                style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.4)" }}>
                {waStatus === "sent" ? "Done" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
