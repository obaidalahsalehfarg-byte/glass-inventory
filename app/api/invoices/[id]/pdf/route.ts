import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

// Public endpoint: generate and serve invoice PDF
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
  const { id } = await params;

  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      customer: true,
      items: { include: { glassItem: true } },
      payments: true,
    },
  });

  if (!invoice) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const settingsRows = await prisma.settings.findMany();
  const settings: Record<string, string> = {};
  settingsRows.forEach((s: any) => { settings[s.key] = s.value; });

  const sym = settings.currency === "JOD" ? "JD" : settings.currency === "EUR" ? "€" : "$";
  const companyName = settings.companyName || "Glass Inventory";

  // ── Generate PDF ──
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 16;
  const contentW = pageW - margin * 2;
  let y = 0;

  // Accent bar
  doc.setFillColor(14, 165, 233);
  doc.rect(0, 0, pageW / 2, 3, "F");
  doc.setFillColor(99, 102, 241);
  doc.rect(pageW / 2, 0, pageW / 2, 3, "F");
  y = 12;

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  doc.text(companyName, margin, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  let companyY = y + 6;
  if (settings.companyPhone) { doc.text(settings.companyPhone, margin, companyY); companyY += 4; }
  if (settings.companyAddress) { doc.text(settings.companyAddress, margin, companyY); companyY += 4; }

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

  doc.setDrawColor(14, 165, 233);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageW - margin, y);
  y += 8;

  // Bill To + Info
  const boxW = (contentW - 6) / 2;
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, boxW, 28, 2, 2, "F");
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
  if (invoice.customer.phone) { doc.text(invoice.customer.phone, margin + 5, custY); custY += 4; }
  if (invoice.customer.address) { doc.text(invoice.customer.address, margin + 5, custY); }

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
  doc.text(`Currency: ${invoice.currency || settings.currency || "USD"}`, rightX + 4, y + 22);

  y += 36;

  // Items table
  const hasDiscount = invoice.items.some((i: any) => i.discountPct > 0);
  const head = [["#", "Part Code", "Description", "Qty", `Price (${sym})`, ...(hasDiscount ? ["Disc"] : []), `Total (${sym})`]];
  const tableBody = invoice.items.map((item: any, i: number) => [
    String(i + 1),
    item.glassItem.partCode,
    item.glassItem.description.substring(0, 40),
    String(item.quantity),
    item.salePrice.toFixed(2),
    ...(hasDiscount ? [item.discountPct > 0 ? `${item.discountPct}%` : "—"] : []),
    item.total.toFixed(2),
  ]);

  autoTable(doc, {
    startY: y,
    head,
    body: tableBody,
    margin: { left: margin, right: margin },
    theme: "grid",
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 7.5, fontStyle: "bold", cellPadding: 3 },
    bodyStyles: { fontSize: 8.5, textColor: [51, 65, 85], cellPadding: 3 },
    alternateRowStyles: { fillColor: [250, 251, 252] },
    columnStyles: {
      0: { cellWidth: 8, halign: "center" },
      1: { cellWidth: 24, textColor: [14, 165, 233], fontStyle: "bold" },
      4: { halign: "right" },
      [hasDiscount ? 6 : 5]: { halign: "right", fontStyle: "bold", textColor: [15, 23, 42] },
    },
  });

  y = (doc as any).lastAutoTable.finalY + 8;

  // Totals
  const totalsX = pageW - margin - 70;
  const subtotal = invoice.subtotal || invoice.items.reduce((s: number, i: any) => s + i.total, 0);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text("Subtotal", totalsX, y);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 41, 59);
  doc.text(`${sym}${subtotal.toFixed(2)}`, pageW - margin, y, { align: "right" });
  y += 6;

  if (invoice.discountType && invoice.discountValue > 0) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text(invoice.discountType === "percent" ? `Discount (${invoice.discountValue}%)` : "Discount", totalsX, y + 2);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(239, 68, 68);
    const da = invoice.discountType === "percent" ? subtotal * invoice.discountValue / 100 : invoice.discountValue;
    doc.text(`-${sym}${da.toFixed(2)}`, pageW - margin, y + 2, { align: "right" });
    y += 6;
  }



  y += 2;
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(totalsX - 4, y - 2, pageW - margin - totalsX + 8, 12, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text("TOTAL", totalsX, y + 6);
  doc.setFontSize(14);
  doc.text(`${sym}${invoice.totalAmount.toFixed(2)}`, pageW - margin, y + 6, { align: "right" });
  y += 18;

  // Payment status
  const paid = invoice.paidAmount || 0;
  const remaining = invoice.totalAmount - paid;
  if (remaining <= 0) {
    doc.setFillColor(240, 253, 244);
    doc.roundedRect(margin, y, contentW, 12, 2, 2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(22, 101, 52);
    doc.text(`FULLY PAID`, margin + 5, y + 8);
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
  y += 18;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Thank you for choosing ${companyName}`, pageW / 2, y + 4, { align: "center" });

  // Output as PDF binary
  const pdfBuffer = Buffer.from(doc.output("arraybuffer"));

  return new NextResponse(pdfBuffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Invoice-${invoice.number}.pdf"`,
    },
  });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "PDF generation failed" }, { status: 500 });
  }
}
