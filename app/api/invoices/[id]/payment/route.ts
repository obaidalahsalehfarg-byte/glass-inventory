import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { getSession } from "@/lib/auth";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
  const { id } = await params;
  const session = await getSession();
  const { amount, note } = await req.json();

  if (!amount || amount <= 0) return NextResponse.json({ error: "Invalid amount" }, { status: 400 });

  const invoice = await prisma.invoice.findUnique({ where: { id } });
  if (!invoice) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });

  const remaining = invoice.totalAmount - invoice.paidAmount;
  if (amount > remaining + 0.01) {
    return NextResponse.json({ error: `Max payable is $${remaining.toFixed(2)}` }, { status: 400 });
  }

  await prisma.invoicePayment.create({ data: { invoiceId: id, amount, note } });

  const newPaid = invoice.paidAmount + amount;
  const updated = await prisma.invoice.update({
    where: { id },
    data: { paidAmount: newPaid },
    include: { customer: true, items: { include: { glassItem: true } }, payments: true },
  });

  await logAudit({
    action: "payment", entity: "invoice", entityId: id,
    before: { paidAmount: invoice.paidAmount },
    after: { paidAmount: newPaid },
    note: `Payment of $${amount.toFixed(2)}${note ? ` — ${note}` : ""}`,
    userId: session?.id,
  });

  // Auto-send PDF receipt when fully paid
  if (newPaid >= invoice.totalAmount && updated.customer?.phone) {
    try {
      const { getStatus, sendPdf: sendWaPdf } = await import("@/lib/whatsapp");
      const waState = getStatus();
      if (waState.status === "connected") {
        // Generate and send PDF in background
        const jsPDF = (await import("jspdf")).default;
        const autoTable = (await import("jspdf-autotable")).default;

        const settingsRows = await prisma.settings.findMany();
        const settings: Record<string, string> = {};
        settingsRows.forEach((s: any) => { settings[s.key] = s.value; });
        const sym = settings.currency === "JOD" ? "JD" : settings.currency === "EUR" ? "€" : "$";
        const companyName = settings.companyName || "Glass Inventory";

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

        doc.setFont("helvetica", "bold"); doc.setFontSize(20); doc.setTextColor(15, 23, 42);
        doc.text(companyName, margin, y);
        doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(100, 116, 139);
        let cy = y + 6;
        if (settings.companyPhone) { doc.text(settings.companyPhone, margin, cy); cy += 4; }
        if (settings.companyAddress) { doc.text(settings.companyAddress, margin, cy); cy += 4; }

        doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(148, 163, 184);
        doc.text("INVOICE", pageW - margin, y - 2, { align: "right" });
        doc.setFontSize(18); doc.setTextColor(14, 165, 233);
        doc.text(updated.number, pageW - margin, y + 6, { align: "right" });
        const dateStr = new Date(updated.date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
        doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(100, 116, 139);
        doc.text(dateStr, pageW - margin, y + 12, { align: "right" });

        y = Math.max(cy, y + 16) + 4;
        doc.setDrawColor(14, 165, 233); doc.setLineWidth(0.8);
        doc.line(margin, y, pageW - margin, y);
        y += 8;

        // Bill to
        const boxW = (contentW - 6) / 2;
        doc.setFillColor(248, 250, 252);
        doc.roundedRect(margin, y, boxW, 24, 2, 2, "F");
        doc.setFillColor(14, 165, 233);
        doc.rect(margin, y, 1.5, 24, "F");
        doc.setFont("helvetica", "bold"); doc.setFontSize(7); doc.setTextColor(148, 163, 184);
        doc.text("BILL TO", margin + 5, y + 5);
        doc.setFontSize(12); doc.setTextColor(15, 23, 42);
        doc.text(updated.customer.name, margin + 5, y + 12);
        doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(71, 85, 105);
        if (updated.customer.phone) doc.text(updated.customer.phone, margin + 5, y + 17);
        y += 32;

        // Items table
        const head = [["#", "Part Code", "Description", "Qty", `Price`, `Total`]];
        const tbody = updated.items.map((item: any, i: number) => [
          String(i + 1), item.glassItem.partCode, item.glassItem.description.substring(0, 40),
          String(item.quantity), `${sym}${item.salePrice.toFixed(2)}`, `${sym}${item.total.toFixed(2)}`,
        ]);
        autoTable(doc, {
          startY: y, head, body: tbody, margin: { left: margin, right: margin }, theme: "grid",
          headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 7.5, fontStyle: "bold", cellPadding: 3 },
          bodyStyles: { fontSize: 8.5, textColor: [51, 65, 85], cellPadding: 3 },
          alternateRowStyles: { fillColor: [250, 251, 252] },
        });
        y = (doc as any).lastAutoTable.finalY + 8;

        // Total
        doc.setFillColor(15, 23, 42);
        doc.roundedRect(pageW - margin - 74, y, 78, 12, 2, 2, "F");
        doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(255, 255, 255);
        doc.text("TOTAL", pageW - margin - 70, y + 8);
        doc.setFontSize(14);
        doc.text(`${sym}${updated.totalAmount.toFixed(2)}`, pageW - margin, y + 8, { align: "right" });
        y += 18;

        // Fully paid
        doc.setFillColor(240, 253, 244);
        doc.roundedRect(margin, y, contentW, 12, 2, 2, "F");
        doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(22, 101, 52);
        doc.text("✓ FULLY PAID", margin + 5, y + 8);
        y += 18;

        doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(148, 163, 184);
        doc.text(`Thank you for choosing ${companyName}`, pageW / 2, y + 4, { align: "center" });

        const pdfBuffer = Buffer.from(doc.output("arraybuffer"));
        const filename = `Invoice-${updated.number}.pdf`;
        const caption = `✅ *Payment received — Thank you!*\n🧾 Invoice ${updated.number} — ${sym}${updated.totalAmount.toFixed(2)} — FULLY PAID`;

        sendWaPdf(updated.customer.phone, pdfBuffer, filename, caption).catch(() => {});
      }
    } catch (e) {
      console.error("Auto-send PDF on payment error:", e);
    }
  }

  return NextResponse.json(updated);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Payment failed" }, { status: 500 });
  }
}
