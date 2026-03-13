"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

export default function PrintInvoicePage() {
  const { id } = useParams();
  const router = useRouter();
  const [invoice, setInvoice] = useState<any>(null);
  const [settings, setSettings] = useState<any>(null);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      fetch(`/api/invoices/${id}`).then(r => r.json()),
      fetch(`/api/settings`).then(r => r.json()),
    ]).then(([inv, s]) => {
      setInvoice(inv);
      setSettings(s);
    });
  }, [id]);

  if (!invoice || !settings) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", fontFamily: "system-ui, -apple-system, sans-serif", background: "#0A0F1E", color: "white" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: "40px", marginBottom: "16px", animation: "pulse 1.5s ease infinite" }}>🧾</div>
        <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "14px" }}>Preparing invoice...</p>
        <style>{`@keyframes pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.1); } }`}</style>
      </div>
    </div>
  );

  const sym = settings.currency === "JOD" ? "JD" : settings.currency === "EUR" ? "€" : "$";
  const subtotal = invoice.subtotal || invoice.items.reduce((s: number, i: any) => s + i.total, 0);
  const paid = invoice.paidAmount || 0;
  const remaining = invoice.totalAmount - paid;
  const hasDiscount = invoice.discountType && invoice.discountValue > 0;


  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');

        * { margin: 0; padding: 0; box-sizing: border-box; }

        body {
          font-family: 'Inter', system-ui, -apple-system, sans-serif;
          background: #0A0F1E;
          color: #1a1a2e;
          -webkit-font-smoothing: antialiased;
        }

        /* ═══ SCREEN VIEW ═══ */
        .screen-wrapper {
          min-height: 100vh;
          padding: 40px 20px;
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        /* Top bar */
        .top-bar {
          width: 100%;
          max-width: 820px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 24px;
          animation: fadeDown 0.5s ease;
        }
        .top-bar-left {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 20px;
          border-radius: 14px;
          font-size: 13px;
          font-weight: 700;
          border: none;
          cursor: pointer;
          transition: all 0.2s ease;
          text-decoration: none;
        }
        .btn:active { transform: scale(0.97); }
        .btn-back {
          background: rgba(255,255,255,0.06);
          color: rgba(255,255,255,0.6);
          border: 1px solid rgba(255,255,255,0.08);
        }
        .btn-back:hover { background: rgba(255,255,255,0.1); color: white; }
        .btn-print {
          background: linear-gradient(135deg, #0EA5E9, #6366F1);
          color: white;
          box-shadow: 0 4px 20px rgba(14,165,233,0.3);
        }
        .btn-print:hover { box-shadow: 0 6px 30px rgba(14,165,233,0.4); transform: translateY(-1px); }
        .btn-download {
          background: rgba(52,211,153,0.1);
          color: #34D399;
          border: 1px solid rgba(52,211,153,0.2);
        }
        .btn-download:hover { background: rgba(52,211,153,0.15); }

        /* Paper container */
        .paper-shadow {
          width: 210mm;
          background: white;
          border-radius: 16px;
          box-shadow: 0 20px 80px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.05);
          overflow: hidden;
          animation: slideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1);
        }

        /* ═══ PAPER CONTENT ═══ */
        .page {
          width: 210mm;
          min-height: 297mm;
          padding: 0;
          background: white;
          position: relative;
        }

        /* Accent stripe at top */
        .accent-stripe {
          height: 6px;
          background: linear-gradient(90deg, #0EA5E9, #6366F1, #8B5CF6);
        }

        .page-inner {
          padding: 14mm 16mm;
        }

        /* ── Header ── */
        .header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 10mm;
        }
        .company-block {}
        .company-name {
          font-size: 20pt;
          font-weight: 900;
          color: #0f172a;
          letter-spacing: -0.5px;
          line-height: 1.1;
        }
        .company-details {
          margin-top: 4px;
          font-size: 8.5pt;
          color: #64748b;
          line-height: 1.6;
        }
        .invoice-badge {
          text-align: right;
        }
        .invoice-word {
          font-size: 10pt;
          font-weight: 800;
          letter-spacing: 4px;
          text-transform: uppercase;
          color: #94a3b8;
        }
        .invoice-number {
          font-size: 22pt;
          font-weight: 900;
          color: #0EA5E9;
          margin-top: 2px;
          letter-spacing: -0.5px;
        }
        .invoice-date {
          font-size: 9pt;
          color: #64748b;
          margin-top: 4px;
        }

        /* ── Divider ── */
        .divider {
          height: 1px;
          background: #e2e8f0;
          margin: 6mm 0;
        }
        .divider-thick {
          height: 2px;
          background: linear-gradient(90deg, #0EA5E9, #6366F1);
          margin: 6mm 0;
          border-radius: 2px;
        }

        /* ── Bill To / Info Grid ── */
        .info-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8mm;
          margin-bottom: 8mm;
        }
        .info-card {
          padding: 5mm 6mm;
          border-radius: 8px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
        }
        .info-card-accent {
          border-left: 3px solid #0EA5E9;
        }
        .info-title {
          font-size: 7pt;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 1.5px;
          color: #94a3b8;
          margin-bottom: 3mm;
        }
        .info-name {
          font-size: 13pt;
          font-weight: 800;
          color: #0f172a;
        }
        .info-detail {
          font-size: 9pt;
          color: #475569;
          margin-top: 1.5mm;
          line-height: 1.5;
        }

        /* ── Items Table ── */
        .items-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 8mm;
          font-size: 9pt;
        }
        .items-table thead th {
          background: #0f172a;
          color: white;
          padding: 3.5mm 4mm;
          text-align: left;
          font-size: 7.5pt;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.8px;
        }
        .items-table thead th:first-child { border-radius: 6px 0 0 0; }
        .items-table thead th:last-child { border-radius: 0 6px 0 0; text-align: right; }
        .items-table thead th.center { text-align: center; }
        .items-table thead th.right { text-align: right; }

        .items-table tbody tr {
          border-bottom: 1px solid #f1f5f9;
        }
        .items-table tbody tr:nth-child(even) {
          background: #fafbfc;
        }
        .items-table tbody tr:last-child {
          border-bottom: 2px solid #e2e8f0;
        }
        .items-table tbody td {
          padding: 3.5mm 4mm;
          color: #334155;
          vertical-align: middle;
        }
        .items-table tbody td.center { text-align: center; }
        .items-table tbody td.right { text-align: right; }
        .items-table tbody td.total-cell {
          text-align: right;
          font-weight: 800;
          color: #0f172a;
        }
        .row-num {
          color: #94a3b8;
          font-size: 8pt;
          font-weight: 600;
        }
        .part-code {
          font-family: 'SF Mono', 'Fira Code', monospace;
          font-size: 8.5pt;
          font-weight: 700;
          color: #0EA5E9;
          background: #f0f9ff;
          padding: 1.5px 6px;
          border-radius: 4px;
          display: inline-block;
        }
        .item-desc {
          font-weight: 600;
          color: #1e293b;
        }
        .item-meta {
          font-size: 7.5pt;
          color: #94a3b8;
          margin-top: 1px;
        }
        .qty-badge {
          display: inline-block;
          background: #f1f5f9;
          padding: 1.5px 8px;
          border-radius: 10px;
          font-weight: 700;
          color: #334155;
          font-size: 9pt;
        }
        .price-cell {
          font-weight: 600;
          color: #475569;
        }

        /* ── Totals Section ── */
        .totals-wrapper {
          display: flex;
          justify-content: flex-end;
          margin-bottom: 8mm;
        }
        .totals-box {
          width: 80mm;
        }
        .total-line {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 2.5mm 0;
          font-size: 9.5pt;
          color: #475569;
        }
        .total-line + .total-line {
          border-top: 1px solid #f1f5f9;
        }
        .total-line .label { font-weight: 500; }
        .total-line .value { font-weight: 700; color: #1e293b; }
        .total-line.discount .value { color: #ef4444; }

        .grand-total {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-top: 3mm;
          padding: 4mm 5mm;
          background: #0f172a;
          border-radius: 8px;
          color: white;
        }
        .grand-total .label {
          font-size: 10pt;
          font-weight: 800;
          letter-spacing: 1px;
          text-transform: uppercase;
        }
        .grand-total .value {
          font-size: 16pt;
          font-weight: 900;
        }

        /* ── Payment Status ── */
        .payment-bar {
          display: flex;
          align-items: center;
          gap: 4mm;
          margin-bottom: 8mm;
          padding: 4mm 5mm;
          border-radius: 8px;
          font-size: 9pt;
        }
        .payment-bar.paid {
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
          color: #166534;
        }
        .payment-bar.partial {
          background: #fefce8;
          border: 1px solid #fde68a;
          color: #854d0e;
        }
        .payment-bar.unpaid {
          background: #fef2f2;
          border: 1px solid #fecaca;
          color: #991b1b;
        }
        .payment-bar .pay-icon { font-size: 16pt; }
        .payment-bar .pay-label { font-weight: 700; flex: 1; }
        .payment-bar .pay-amount { font-size: 12pt; font-weight: 900; }

        /* ── Footer ── */
        .footer-section {
          margin-top: auto;
          padding-top: 6mm;
          border-top: 1px solid #e2e8f0;
        }
        .footer-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8mm;
        }
        .footer-block {}
        .footer-title {
          font-size: 7pt;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 1.5px;
          color: #94a3b8;
          margin-bottom: 3mm;
        }
        .footer-text {
          font-size: 8.5pt;
          color: #475569;
          line-height: 1.6;
        }
        .signature-line {
          margin-top: 15mm;
          width: 55mm;
          border-bottom: 1px solid #cbd5e1;
        }
        .signature-label {
          font-size: 7pt;
          color: #94a3b8;
          margin-top: 2mm;
        }

        /* ── Thank You ── */
        .thank-you {
          text-align: center;
          margin-top: 8mm;
          padding-top: 5mm;
          border-top: 1px dashed #e2e8f0;
          font-size: 9pt;
          color: #94a3b8;
          font-weight: 600;
        }

        /* ═══ ANIMATIONS ═══ */
        @keyframes fadeDown { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(30px); } to { opacity: 1; transform: translateY(0); } }

        /* ═══ PRINT STYLES ═══ */
        @media print {
          @page { size: A4; margin: 0; }
          body { background: white !important; }
          .no-print { display: none !important; }
          .screen-wrapper { padding: 0; min-height: auto; background: white; }
          .paper-shadow { box-shadow: none; border-radius: 0; width: 100%; }
          .page { width: 100%; min-height: auto; }
          .accent-stripe { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          .items-table thead th { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          .grand-total { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          .payment-bar { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          .part-code { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
        }

        /* ═══ RESPONSIVE ═══ */
        @media (max-width: 900px) {
          .paper-shadow { width: 100%; border-radius: 12px; }
          .page { width: 100%; padding: 0; }
          .page-inner { padding: 8mm; }
        }
      `}</style>

      <div className="screen-wrapper">
        {/* ── Top Bar (screen only) ── */}
        <div className="top-bar no-print">
          <div className="top-bar-left">
            <button className="btn btn-back" onClick={() => router.push(`/dashboard/invoices/${id}`)}>
              ← Back
            </button>
            <span style={{ color: "rgba(255,255,255,0.3)", fontSize: "13px" }}>
              {invoice.number}
            </span>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <button className="btn btn-download" onClick={() => window.print()}>
              📄 Save as PDF
            </button>
            <button className="btn btn-print" onClick={() => window.print()}>
              🖨️ Print
            </button>
          </div>
        </div>

        {/* ── Paper ── */}
        <div className="paper-shadow">
          <div className="page">
            {/* Accent stripe */}
            <div className="accent-stripe"></div>

            <div className="page-inner">
              {/* ── Header ── */}
              <div className="header">
                <div className="company-block">
                  <div className="company-name">{settings.companyName || "Glass Inventory"}</div>
                  <div className="company-details">
                    {settings.companyPhone && <>📞 {settings.companyPhone}<br /></>}
                    {settings.companyAddress && <>📍 {settings.companyAddress}<br /></>}
                    {!settings.companyPhone && !settings.companyAddress && "Car Glass Management System"}
                  </div>
                </div>
                <div className="invoice-badge">
                  <div className="invoice-word">Invoice</div>
                  <div className="invoice-number">{invoice.number}</div>
                  <div className="invoice-date">
                    {new Date(invoice.date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
                  </div>
                </div>
              </div>

              <div className="divider-thick"></div>

              {/* ── Bill To / Invoice Info ── */}
              <div className="info-grid">
                <div className="info-card info-card-accent">
                  <div className="info-title">Bill To</div>
                  <div className="info-name">{invoice.customer.name}</div>
                  {invoice.customer.phone && <div className="info-detail">📞 {invoice.customer.phone}</div>}
                  {invoice.customer.address && <div className="info-detail">📍 {invoice.customer.address}</div>}
                </div>
                <div className="info-card">
                  <div className="info-title">Invoice Info</div>
                  <div className="info-detail" style={{ marginTop: 0 }}>
                    <strong>Invoice #:</strong> {invoice.number}<br />
                    <strong>Date:</strong> {new Date(invoice.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}<br />
                    <strong>Currency:</strong> {invoice.currency || settings.currency || "USD"}
                    {invoice.notes && <><br /><strong>Note:</strong> {invoice.notes}</>}
                  </div>
                </div>
              </div>

              {/* ── Items Table ── */}
              <table className="items-table">
                <thead>
                  <tr>
                    <th style={{ width: "5%" }}>#</th>
                    <th style={{ width: "14%" }}>Part Code</th>
                    <th style={{ width: "35%" }}>Description</th>
                    <th className="center" style={{ width: "9%" }}>Color</th>
                    <th className="center" style={{ width: "7%" }}>Qty</th>
                    <th className="right" style={{ width: "13%" }}>Unit Price</th>
                    {invoice.items.some((i: any) => i.discountPct > 0) && <th className="center" style={{ width: "7%" }}>Disc</th>}
                    <th className="right" style={{ width: "13%" }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.items.map((item: any, i: number) => (
                    <tr key={item.id}>
                      <td><span className="row-num">{i + 1}</span></td>
                      <td><span className="part-code">{item.glassItem.partCode}</span></td>
                      <td>
                        <div className="item-desc">{item.glassItem.description}</div>
                        {item.glassItem.dimensions && <div className="item-meta">{item.glassItem.dimensions}</div>}
                      </td>
                      <td className="center" style={{ color: "#64748b" }}>{item.glassItem.color || "—"}</td>
                      <td className="center"><span className="qty-badge">{item.quantity}</span></td>
                      <td className="right price-cell">{sym}{item.salePrice.toFixed(2)}</td>
                      {invoice.items.some((i: any) => i.discountPct > 0) && (
                        <td className="center" style={{ color: item.discountPct > 0 ? "#ef4444" : "#94a3b8", fontWeight: 600 }}>
                          {item.discountPct > 0 ? `${item.discountPct}%` : "—"}
                        </td>
                      )}
                      <td className="total-cell">{sym}{item.total.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* ── Totals ── */}
              <div className="totals-wrapper">
                <div className="totals-box">
                  <div className="total-line">
                    <span className="label">Subtotal</span>
                    <span className="value">{sym}{subtotal.toFixed(2)}</span>
                  </div>

                  {hasDiscount && (
                    <div className="total-line discount">
                      <span className="label">Discount {invoice.discountType === "percent" ? `(${invoice.discountValue}%)` : ""}</span>
                      <span className="value">
                        −{sym}{invoice.discountType === "percent"
                          ? (subtotal * invoice.discountValue / 100).toFixed(2)
                          : invoice.discountValue.toFixed(2)}
                      </span>
                    </div>
                  )}

                  <div className="grand-total">
                    <span className="label">Total</span>
                    <span className="value">{sym}{invoice.totalAmount.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* ── Payment Status ── */}
              <div className={`payment-bar ${remaining <= 0 ? "paid" : paid > 0 ? "partial" : "unpaid"}`}>
                <span className="pay-icon">{remaining <= 0 ? "✅" : paid > 0 ? "⏳" : "💰"}</span>
                <div>
                  <div className="pay-label">
                    {remaining <= 0 ? "Fully Paid" : paid > 0 ? "Partially Paid" : "Payment Due"}
                  </div>
                  {paid > 0 && remaining > 0 && (
                    <div style={{ fontSize: "8pt", fontWeight: 500, marginTop: "1px" }}>
                      Paid: {sym}{paid.toFixed(2)} · Remaining: {sym}{remaining.toFixed(2)}
                    </div>
                  )}
                </div>
                <span className="pay-amount">
                  {remaining <= 0 ? `${sym}${paid.toFixed(2)}` : `${sym}${remaining.toFixed(2)}`}
                </span>
              </div>

              {/* ── Footer ── */}
              <div className="footer-section">
                <div className="footer-grid">
                  <div className="footer-block">
                    <div className="footer-title">Terms & Notes</div>
                    <div className="footer-text">
                      {invoice.notes || "Thank you for your business!"}
                    </div>
                  </div>
                  <div className="footer-block" style={{ textAlign: "right" }}>
                    <div className="footer-title">Authorized Signature</div>
                    <div className="signature-line" style={{ marginLeft: "auto" }}></div>
                    <div className="signature-label" style={{ textAlign: "right" }}>Sign & Stamp</div>
                  </div>
                </div>

                <div className="thank-you">
                  Thank you for choosing {settings.companyName || "Glass Inventory"} 🪟
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
