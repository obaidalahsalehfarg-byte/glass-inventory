import { prisma } from "./prisma";

export async function createNotification(params: {
  type: string;
  title: string;
  message: string;
  entityId?: string;
}) {
  await prisma.notification.create({ data: params });
}

export async function checkLowStock(glassItemId: string) {
  const item = await prisma.glassItem.findUnique({ where: { id: glassItemId } });
  if (!item) return;

  if (item.quantity <= item.lowStockThreshold && item.quantity > 0) {
    // Check if we already have an unread low_stock notification for this item
    // Check for any notification for this item in last 24h (read or unread)
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const existing = await prisma.notification.findFirst({
      where: { type: "low_stock", entityId: item.id, createdAt: { gte: oneDayAgo } },
    });
    if (!existing) {
      await createNotification({
        type: "low_stock",
        title: `Low Stock: ${item.description}`,
        message: `"${item.description}" (${item.partCode}) has only ${item.quantity} left (threshold: ${item.lowStockThreshold})`,
        entityId: item.id,
      });
    }
  } else if (item.quantity === 0) {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const existing = await prisma.notification.findFirst({
      where: { type: "low_stock", entityId: item.id, createdAt: { gte: oneDayAgo } },
    });
    if (!existing) {
      await createNotification({
        type: "low_stock",
        title: `Out of Stock: ${item.description}`,
        message: `"${item.description}" (${item.partCode}) is out of stock!`,
        entityId: item.id,
      });
    }
  }
}

export async function checkPaymentDue() {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const overdueInvoices = await prisma.invoice.findMany({
    where: {
      status: "active",
      date: { lte: thirtyDaysAgo },
      paidAmount: { lt: prisma.invoice.fields.totalAmount as any },
    },
    include: { customer: true },
  });

  // Simpler approach: find invoices where paidAmount < totalAmount and date > 30 days
  const allUnpaid = await prisma.invoice.findMany({
    where: { status: "active", date: { lte: thirtyDaysAgo } },
    include: { customer: true },
  });

  for (const inv of allUnpaid) {
    if (inv.paidAmount >= inv.totalAmount) continue;
    // Check for any notification for this invoice in last 24h (read or unread)
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const existing = await prisma.notification.findFirst({
      where: { type: "payment_due", entityId: inv.id, createdAt: { gte: oneDayAgo } },
    });
    if (!existing) {
      const remaining = inv.totalAmount - inv.paidAmount;
      await createNotification({
        type: "payment_due",
        title: `Payment Overdue: ${inv.number}`,
        message: `${inv.customer.name} owes $${remaining.toFixed(2)} on ${inv.number} (${Math.floor((Date.now() - inv.date.getTime()) / 86400000)} days overdue)`,
        entityId: inv.id,
      });
    }
  }
}
