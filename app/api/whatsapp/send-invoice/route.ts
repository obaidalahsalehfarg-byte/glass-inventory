import { NextRequest, NextResponse } from "next/server";
import { sendText, sendPdf, getStatus } from "@/lib/whatsapp";
import { prisma } from "@/lib/prisma";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export async function POST(req: NextRequest) {
  try {
    const { invoiceId, mode } = await req.json();

    if (!invoiceId) {
      return NextResponse.json({ error: "invoiceId is required" }, { status: 400 });
    }

    const state = getStatus();
    if (state.status !== "connected") {
      return NextResponse.json({ error: "WhatsApp not connected. Go to Settings → WhatsApp." }, { status: 503 });
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        customer: true,
        items: { include: { glassItem: true } },
        payments: true,
      },
    });

    if (!invoice) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    if (!invoice.customer.phone) return NextResponse.json({ error: "Customer has no phone number" }, { status: 400 });

    const settingsRows = await prisma.settings.findMany();
    const settings: Record<string, string> = {};
    settingsRows.forEach((s: any) => { settings[s.key] = s.value; });

    const sym = settings.currency === "JOD" ? "JD" : settings.currency === "EUR" ? "€" : "$";
    const companyName = settings.companyName || "Glass Inventory";

    if (mode === "payment-link") {
      // ── Payment link with Wish Money ──
      const remaining = invoice.totalAmount - (invoice.paidAmount || 0);
      const wishNumber = settings.wishMoneyNumber || "";
      const fakePayLink = `https://pay.example.com/invoice/${invoice.number}?amount=${remaining.toFixed(2)}`;

      let msg = `💳 *Payment Request*\n`;
      msg += `${"─".repeat(25)}\n\n`;
      msg += `Dear *${invoice.customer.name}*,\n\n`;
      msg += `🧾 Invoice: *${invoice.number}*\n`;
      msg += `💰 Amount Due: *${sym}${remaining.toFixed(2)}*\n\n`;

      msg += `👇 *Click to pay:*\n${fakePayLink}\n\n`;

      if (wishNumber) {
        msg += `💚 *Or pay via Wish Money:*\n`;
        msg += `📱 Send *${sym}${remaining.toFixed(2)}* to:\n`;
        msg += `👉 *${wishNumber}*\n\n`;
        msg += `📝 Note: Write *${invoice.number}* in the transfer note\n\n`;
      }

      msg += `After payment, please send us a screenshot for confirmation ✅\n\n`;
      msg += `Thank you for choosing ${companyName} 🙏`;

      const result = await sendText(invoice.customer.phone, msg);
      if (!result.success) return NextResponse.json({ error: result.error }, { status: 500 });

      await logAudit(invoiceId, invoice.customer.phone, "payment-link");
      return NextResponse.json({ success: true });
    }

    if (mode === "credit") {
      // ── Credit: Payment request message ──
      const remaining = invoice.totalAmount - (invoice.paidAmount || 0);
      let msg = `📋 *Payment Request*\n`;
      msg += `${"─".repeat(25)}\n\n`;
      msg += `Dear *${invoice.customer.name}*,\n\n`;
      msg += `This is a payment request for Invoice *${invoice.number}*\n`;
      msg += `📅 ${new Date(invoice.date).toLocaleDateString()}\n\n`;
      msg += `*Items:*\n`;
      invoice.items.forEach((item: any, i: number) => {
        msg += `  ${i + 1}. ${item.glassItem.partCode} — ${item.glassItem.description}\n`;
        msg += `     ${item.quantity} × ${sym}${item.salePrice.toFixed(2)} = ${sym}${item.total.toFixed(2)}\n`;
      });
      msg += `\n${"─".repeat(25)}\n`;
      msg += `💰 *Total: ${sym}${invoice.totalAmount.toFixed(2)}*\n`;
      if ((invoice.paidAmount || 0) > 0) {
        msg += `✅ Paid: ${sym}${invoice.paidAmount.toFixed(2)}\n`;
      }
      msg += `⚠️ *Amount Due: ${sym}${remaining.toFixed(2)}*\n\n`;
      msg += `Please make the payment at your earliest convenience.\n`;
      msg += `Thank you for choosing ${companyName} 🙏`;

      const result = await sendText(invoice.customer.phone, msg);
      if (!result.success) return NextResponse.json({ error: result.error }, { status: 500 });

      await logAudit(invoiceId, invoice.customer.phone, "credit");
      return NextResponse.json({ success: true });
    }

    if (mode === "text") {
      // ── Text message ──
      let msg = `🧾 *Invoice ${invoice.number}*\n`;
      msg += `📅 ${new Date(invoice.date).toLocaleDateString()}\n`;
      msg += `🏢 ${companyName}\n\n`;
      invoice.items.forEach((item: any, i: number) => {
        msg += `${i + 1}. ${item.glassItem.partCode} — ${item.glassItem.description}\n`;
        msg += `   ${item.quantity} × ${sym}${item.salePrice.toFixed(2)} = ${sym}${item.total.toFixed(2)}\n`;
      });
      msg += `\n💰 *Total: ${sym}${invoice.totalAmount.toFixed(2)}*\n`;
      const paid = invoice.paidAmount || 0;
      if (paid > 0 && paid < invoice.totalAmount) {
        msg += `✅ Paid: ${sym}${paid.toFixed(2)}\n`;
        msg += `⏳ Remaining: ${sym}${(invoice.totalAmount - paid).toFixed(2)}\n`;
      } else if (paid >= invoice.totalAmount) {
        msg += `✅ *Fully Paid*\n`;
      }
      msg += `\nThank you for choosing ${companyName} 🙏`;

      const result = await sendText(invoice.customer.phone, msg);
      if (!result.success) return NextResponse.json({ error: result.error }, { status: 500 });

      await logAudit(invoiceId, invoice.customer.phone, "text");
      return NextResponse.json({ success: true });
    }

    // ── PDF mode: generate + send as document ──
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
    let cy = y + 6;
    if (settings.companyPhone) { doc.text(settings.companyPhone, margin, cy); cy += 4; }
    if (settings.companyAddress) { doc.text(settings.companyAddress, margin, cy); cy += 4; }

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

    y = Math.max(cy, y + 16) + 4;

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
    doc.setFont("helvetica", "bold"); doc.setFontSize(7); doc.setTextColor(148, 163, 184);
    doc.text("BILL TO", margin + 5, y + 5);
    doc.setFontSize(12); doc.setTextColor(15, 23, 42);
    doc.text(invoice.customer.name, margin + 5, y + 12);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(71, 85, 105);
    let cuy = y + 17;
    if (invoice.customer.phone) { doc.text(invoice.customer.phone, margin + 5, cuy); cuy += 4; }
    if (invoice.customer.address) { doc.text(invoice.customer.address, margin + 5, cuy); }

    const rx = margin + boxW + 6;
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(rx, y, boxW, 28, 2, 2, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(7); doc.setTextColor(148, 163, 184);
    doc.text("INVOICE DETAILS", rx + 4, y + 5);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(71, 85, 105);
    doc.text(`Invoice #: ${invoice.number}`, rx + 4, y + 12);
    doc.text(`Date: ${dateStr}`, rx + 4, y + 17);
    doc.text(`Currency: ${invoice.currency || settings.currency || "USD"}`, rx + 4, y + 22);
    y += 36;

    // Items table
    const hasDisc = invoice.items.some((i: any) => i.discountPct > 0);
    const head = [["#", "Part Code", "Description", "Qty", `Price (${sym})`, ...(hasDisc ? ["Disc"] : []), `Total (${sym})`]];
    const tbody = invoice.items.map((item: any, i: number) => [
      String(i + 1),
      item.glassItem.partCode,
      item.glassItem.description.substring(0, 40),
      String(item.quantity),
      item.salePrice.toFixed(2),
      ...(hasDisc ? [item.discountPct > 0 ? `${item.discountPct}%` : "—"] : []),
      item.total.toFixed(2),
    ]);

    autoTable(doc, {
      startY: y, head, body: tbody,
      margin: { left: margin, right: margin },
      theme: "grid",
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 7.5, fontStyle: "bold", cellPadding: 3 },
      bodyStyles: { fontSize: 8.5, textColor: [51, 65, 85], cellPadding: 3 },
      alternateRowStyles: { fillColor: [250, 251, 252] },
      columnStyles: {
        0: { cellWidth: 8, halign: "center" },
        1: { cellWidth: 24, textColor: [14, 165, 233], fontStyle: "bold" },
        4: { halign: "right" },
        [hasDisc ? 6 : 5]: { halign: "right", fontStyle: "bold", textColor: [15, 23, 42] },
      },
    });
    y = (doc as any).lastAutoTable.finalY + 8;

    // Totals
    const tx = pageW - margin - 70;
    const subtotal = invoice.subtotal || invoice.items.reduce((s: number, i: any) => s + i.total, 0);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(71, 85, 105);
    doc.text("Subtotal", tx, y);
    doc.setFont("helvetica", "bold"); doc.setTextColor(30, 41, 59);
    doc.text(`${sym}${subtotal.toFixed(2)}`, pageW - margin, y, { align: "right" });
    y += 6;

    if (invoice.discountType && invoice.discountValue > 0) {
      doc.setFont("helvetica", "normal"); doc.setTextColor(71, 85, 105);
      doc.text(invoice.discountType === "percent" ? `Discount (${invoice.discountValue}%)` : "Discount", tx, y + 2);
      doc.setFont("helvetica", "bold"); doc.setTextColor(239, 68, 68);
      const da = invoice.discountType === "percent" ? subtotal * invoice.discountValue / 100 : invoice.discountValue;
      doc.text(`-${sym}${da.toFixed(2)}`, pageW - margin, y + 2, { align: "right" });
      y += 6;
    }

    y += 2;

    // Total box
    doc.setFillColor(15, 23, 42);
    doc.roundedRect(tx - 4, y - 2, pageW - margin - tx + 8, 12, 2, 2, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(255, 255, 255);
    doc.text("TOTAL", tx, y + 6);
    doc.setFontSize(14);
    doc.text(`${sym}${invoice.totalAmount.toFixed(2)}`, pageW - margin, y + 6, { align: "right" });
    y += 18;

    // Payment status
    const paid = invoice.paidAmount || 0;
    const rem = invoice.totalAmount - paid;
    if (rem <= 0) {
      doc.setFillColor(240, 253, 244);
      doc.roundedRect(margin, y, contentW, 12, 2, 2, "F");
      doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(22, 101, 52);
      doc.text("FULLY PAID", margin + 5, y + 8);
    } else if (paid > 0) {
      doc.setFillColor(254, 252, 232);
      doc.roundedRect(margin, y, contentW, 12, 2, 2, "F");
      doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(133, 77, 14);
      doc.text(`PAID: ${sym}${paid.toFixed(2)}  |  REMAINING: ${sym}${rem.toFixed(2)}`, margin + 5, y + 8);
    } else {
      doc.setFillColor(254, 242, 242);
      doc.roundedRect(margin, y, contentW, 12, 2, 2, "F");
      doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(153, 27, 27);
      doc.text(`PAYMENT DUE: ${sym}${rem.toFixed(2)}`, margin + 5, y + 8);
    }
    y += 18;

    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(148, 163, 184);
    doc.text(`Thank you for choosing ${companyName}`, pageW / 2, y + 4, { align: "center" });

    // Convert to Buffer and send
    const pdfArrayBuffer = doc.output("arraybuffer");
    const pdfBuffer = Buffer.from(pdfArrayBuffer);
    const filename = `Invoice-${invoice.number}.pdf`;
    const caption = `🧾 Invoice ${invoice.number} — ${sym}${invoice.totalAmount.toFixed(2)}`;

    const result = await sendPdf(invoice.customer.phone, pdfBuffer, filename, caption);
    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    await logAudit(invoiceId, invoice.customer.phone, "pdf");
    return NextResponse.json({ success: true });
  } catch (e: any) {
    console.error("WhatsApp send-invoice error:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

async function logAudit(invoiceId: string, phone: string, type: string) {
  try {
    await prisma.auditLog.create({
      data: {
        action: "whatsapp_sent",
        entity: "invoice",
        entityId: invoiceId,
        after: JSON.stringify({ phone, type }),
        note: `Invoice ${type} sent via WhatsApp to ${phone}`,
      },
    });
  } catch {}
}
