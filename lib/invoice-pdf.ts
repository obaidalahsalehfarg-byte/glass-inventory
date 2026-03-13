import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface InvoiceData {
  invoice: any;
  settings: any;
}

export function generateInvoicePDF({ invoice, settings }: InvoiceData): jsPDF {
  const sym = settings?.currency === "JOD" ? "JD" : settings?.currency === "EUR" ? "€" : "$";
  const companyName = settings?.companyName || "Glass Inventory";
  const companyPhone = settings?.companyPhone || "";
  const companyAddress = settings?.companyAddress || "";

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 16;
  const contentW = pageW - margin * 2;
  let y = 0;

  // ── Accent bar at top ──
  doc.setFillColor(14, 165, 233);
  doc.rect(0, 0, pageW / 2, 3, "F");
  doc.setFillColor(99, 102, 241);
  doc.rect(pageW / 2, 0, pageW / 2, 3, "F");
  y = 12;

  // ── Header ──
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  doc.text(companyName, margin, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  let companyY = y + 6;
  if (companyPhone) { doc.text(companyPhone, margin, companyY); companyY += 4; }
  if (companyAddress) { doc.text(companyAddress, margin, companyY); companyY += 4; }

  // Invoice title (right side)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184);
  doc.text("INVOICE", pageW - margin, y - 2, { align: "right" });

  doc.setFontSize(18);
  doc.setTextColor(14, 165, 233);
  doc.text(invoice.number, pageW - margin, y + 6, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  const dateStr = new Date(invoice.date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  doc.text(dateStr, pageW - margin, y + 12, { align: "right" });

  y = Math.max(companyY, y + 16) + 4;

  // ── Divider ──
  doc.setDrawColor(14, 165, 233);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageW - margin, y);
  y += 8;

  // ── Bill To & Invoice Info boxes ──
  const boxW = (contentW - 6) / 2;

  // Bill To box
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, boxW, 28, 2, 2, "F");
  // Blue left accent
  doc.setFillColor(14, 165, 233);
  doc.rect(margin, y, 1.5, 28, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text("BILL TO", margin + 5, y + 5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(invoice.customer.name, margin + 5, y + 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  let custY = y + 17;
  if (invoice.customer.phone) { doc.text(`${invoice.customer.phone}`, margin + 5, custY); custY += 4; }
  if (invoice.customer.address) { doc.text(`${invoice.customer.address}`, margin + 5, custY); }

  // Invoice Info box
  const rightX = margin + boxW + 6;
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(rightX, y, boxW, 28, 2, 2, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text("INVOICE DETAILS", rightX + 4, y + 5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Invoice #: ${invoice.number}`, rightX + 4, y + 12);
  doc.text(`Date: ${dateStr}`, rightX + 4, y + 17);
  doc.text(`Currency: ${invoice.currency || settings?.currency || "USD"}`, rightX + 4, y + 22);
  if (invoice.notes) {
    doc.setFontSize(8);
    doc.text(`Note: ${invoice.notes.substring(0, 40)}`, rightX + 4, y + 27);
  }

  y += 36;

  // ── Items Table ──
  const hasDiscount = invoice.items.some((i: any) => i.discountPct > 0);

  const head = [["#", "Part Code", "Description", "Color", "Qty", `Price (${sym})`, ...(hasDiscount ? ["Disc"] : []), `Total (${sym})`]];
  const body = invoice.items.map((item: any, i: number) => [
    String(i + 1),
    item.glassItem.partCode,
    item.glassItem.description.substring(0, 35),
    item.glassItem.color || "—",
    String(item.quantity),
    item.salePrice.toFixed(2),
    ...(hasDiscount ? [item.discountPct > 0 ? `${item.discountPct}%` : "—"] : []),
    item.total.toFixed(2),
  ]);

  autoTable(doc, {
    startY: y,
    head,
    body,
    margin: { left: margin, right: margin },
    theme: "grid",
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: "bold",
      cellPadding: 3,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [51, 65, 85],
      cellPadding: 3,
    },
    alternateRowStyles: {
      fillColor: [250, 251, 252],
    },
    columnStyles: {
      0: { cellWidth: 8, halign: "center", textColor: [148, 163, 184] },
      1: { cellWidth: 24, textColor: [14, 165, 233], fontStyle: "bold", fontSize: 8 },
      2: { cellWidth: "auto" },
      3: { cellWidth: 16, halign: "center" },
      4: { cellWidth: 12, halign: "center", fontStyle: "bold" },
      5: { cellWidth: 22, halign: "right" },
      ...(hasDiscount ? { 6: { cellWidth: 14, halign: "center" } } : {}),
      [hasDiscount ? 7 : 6]: { cellWidth: 24, halign: "right", fontStyle: "bold", textColor: [15, 23, 42] },
    },
  });

  y = (doc as any).lastAutoTable.finalY + 8;

  // ── Totals ──
  const totalsX = pageW - margin - 70;
  const subtotal = invoice.subtotal || invoice.items.reduce((s: number, i: any) => s + i.total, 0);
  const hasDiscountInv = invoice.discountType && invoice.discountValue > 0;


  // Subtotal
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text("Subtotal", totalsX, y);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 41, 59);
  doc.text(`${sym}${subtotal.toFixed(2)}`, pageW - margin, y, { align: "right" });
  y += 6;

  // Discount
  if (hasDiscountInv) {
    doc.setDrawColor(241, 245, 249);
    doc.line(totalsX, y - 2, pageW - margin, y - 2);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    const discLabel = invoice.discountType === "percent" ? `Discount (${invoice.discountValue}%)` : "Discount";
    doc.text(discLabel, totalsX, y + 2);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(239, 68, 68);
    const discAmount = invoice.discountType === "percent" ? subtotal * invoice.discountValue / 100 : invoice.discountValue;
    doc.text(`-${sym}${discAmount.toFixed(2)}`, pageW - margin, y + 2, { align: "right" });
    y += 6;
  }



  y += 2;

  // Grand total box
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(totalsX - 4, y - 2, pageW - margin - totalsX + 8, 12, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text("TOTAL", totalsX, y + 6);
  doc.setFontSize(14);
  doc.text(`${sym}${invoice.totalAmount.toFixed(2)}`, pageW - margin, y + 6, { align: "right" });
  y += 18;

  // ── Payment Status ──
  const paid = invoice.paidAmount || 0;
  const remaining = invoice.totalAmount - paid;

  if (remaining <= 0) {
    doc.setFillColor(240, 253, 244);
    doc.roundedRect(margin, y, contentW, 12, 2, 2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(22, 101, 52);
    doc.text(`✓ FULLY PAID — ${sym}${paid.toFixed(2)}`, margin + 5, y + 8);
  } else if (paid > 0) {
    doc.setFillColor(254, 252, 232);
    doc.roundedRect(margin, y, contentW, 12, 2, 2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(133, 77, 14);
    doc.text(`PARTIALLY PAID: ${sym}${paid.toFixed(2)}  |  REMAINING: ${sym}${remaining.toFixed(2)}`, margin + 5, y + 8);
  } else {
    doc.setFillColor(254, 242, 242);
    doc.roundedRect(margin, y, contentW, 12, 2, 2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(153, 27, 27);
    doc.text(`PAYMENT DUE: ${sym}${remaining.toFixed(2)}`, margin + 5, y + 8);
  }
  y += 20;

  // ── Footer ──
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageW - margin, y);
  y += 6;

  // Notes
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text("TERMS & NOTES", margin, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(invoice.notes || "Thank you for your business!", margin, y + 5);

  // Signature
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text("AUTHORIZED SIGNATURE", pageW - margin - 55, y);
  doc.setDrawColor(203, 213, 225);
  doc.line(pageW - margin - 55, y + 18, pageW - margin, y + 18);
  doc.setFontSize(7);
  doc.text("Sign & Stamp", pageW - margin - 55, y + 22);

  // Thank you
  y += 30;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageW - margin, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Thank you for choosing ${companyName}`, pageW / 2, y + 6, { align: "center" });

  return doc;
}

export function getInvoicePDFBase64({ invoice, settings }: InvoiceData): string {
  const doc = generateInvoicePDF({ invoice, settings });
  // Returns base64 string without the data:... prefix
  return doc.output("datauristring").split(",")[1];
}

export function getInvoicePDFBlob({ invoice, settings }: InvoiceData): Blob {
  const doc = generateInvoicePDF({ invoice, settings });
  return doc.output("blob");
}
