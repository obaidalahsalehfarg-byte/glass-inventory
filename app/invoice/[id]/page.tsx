"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

export default function PublicInvoicePage() {
  const { id } = useParams();
  const [invoice, setInvoice] = useState<any>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (id) {
      fetch(`/api/invoices/${id}/share`)
        .then(r => { if (!r.ok) throw new Error(); return r.json(); })
        .then(setInvoice)
        .catch(() => setError(true));
    }
  }, [id]);

  if (error) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "#070D1A" }}>
      <p style={{ color: "rgba(255,255,255,0.3)" }}>Invoice not found</p>
    </div>
  );

  if (!invoice) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "#070D1A" }}>
      <p style={{ color: "rgba(255,255,255,0.3)" }}>Loading...</p>
    </div>
  );

  const remaining = invoice.totalAmount - invoice.paidAmount;

  return (
    <div className="min-h-screen py-10 px-4" style={{ background: "#070D1A" }}>
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-4" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>
            <span className="text-2xl">🪟</span>
          </div>
          <h1 className="text-2xl font-black text-white">Glass Inventory</h1>
          <p className="text-sm mt-1" style={{ color: "rgba(255,255,255,0.35)" }}>Invoice</p>
        </div>

        <div className="rounded-3xl border overflow-hidden" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
          <div className="p-6 border-b" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs font-semibold uppercase" style={{ color: "rgba(255,255,255,0.3)" }}>Bill To</p>
                <p className="text-lg font-extrabold text-white">{invoice.customer.name}</p>
                {invoice.customer.phone && <p className="text-sm" style={{ color: "rgba(255,255,255,0.4)" }}>📞 {invoice.customer.phone}</p>}
              </div>
              <div className="text-right">
                <p className="font-black text-xl" style={{ color: "#38BDF8" }}>{invoice.number}</p>
                <p className="text-sm" style={{ color: "rgba(255,255,255,0.4)" }}>{new Date(invoice.date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</p>
              </div>
            </div>
          </div>

          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: "rgba(255,255,255,0.03)" }}>
                {["#", "Description", "Qty", "Price", "Total"].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase" style={{ color: "rgba(255,255,255,0.25)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((item: any, i: number) => (
                <tr key={i} className="border-t" style={{ borderColor: "rgba(255,255,255,0.04)" }}>
                  <td className="px-4 py-3 text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>{i + 1}</td>
                  <td className="px-4 py-3 font-medium text-white">{item.description}</td>
                  <td className="px-4 py-3 text-center font-bold text-white">{item.quantity}</td>
                  <td className="px-4 py-3 font-bold" style={{ color: "#A78BFA" }}>${item.salePrice.toFixed(2)}</td>
                  <td className="px-4 py-3 font-extrabold" style={{ color: "#34D399" }}>${item.total.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="p-6 border-t" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
            <div className="flex justify-between items-center mb-3">
              <span className="font-bold text-white">Total</span>
              <span className="text-3xl font-extrabold" style={{ color: "#34D399" }}>${invoice.totalAmount.toFixed(2)}</span>
            </div>
            {remaining > 0 && (
              <div className="flex justify-between items-center">
                <span style={{ color: "rgba(255,255,255,0.4)" }}>Remaining</span>
                <span className="text-xl font-bold" style={{ color: "#F87171" }}>${remaining.toFixed(2)}</span>
              </div>
            )}
            {remaining <= 0 && (
              <p className="text-center font-bold" style={{ color: "#34D399" }}>✅ Fully Paid</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
