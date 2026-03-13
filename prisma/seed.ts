import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  // ── Users ──
  const admin = await prisma.user.create({
    data: {
      username: "admin",
      passwordHash: await hash("admin123", 10),
      role: "admin",
      displayName: "Admin",
    },
  });

  const emp = await prisma.user.create({
    data: {
      username: "omar",
      passwordHash: await hash("omar123", 10),
      role: "employee",
      displayName: "Omar",
    },
  });

  // ── Settings ──
  await prisma.settings.create({
    data: {
      id: "global",
      currency: "USD",
      taxRate: 0,
      companyName: "Al-Noor Glass",
      companyPhone: "+962 79 123 4567",
      companyAddress: "Amman, Jordan",
    },
  });

  // ── Suppliers ──
  const supplier1 = await prisma.supplier.create({
    data: {
      name: "XYZ Glass Co.",
      contactPerson: "Ahmad",
      phone: "+86 138 0000 1111",
      email: "ahmad@xyzglass.cn",
      country: "China",
      shippingCost: 4.5,
    },
  });

  const supplier2 = await prisma.supplier.create({
    data: {
      name: "Euro Glass Ltd.",
      contactPerson: "Hans",
      phone: "+49 170 222 3333",
      email: "hans@euroglass.de",
      country: "Germany",
      shippingCost: 6.0,
    },
  });

  // ── Glass Items ──
  const glass1 = await prisma.glassItem.create({
    data: {
      partCode: "FW-TOY-001",
      refCode: "DW1234",
      description: "Toyota Camry 2018-2023 Front Windshield",
      dimensions: "1400x800mm",
      color: "Green tint",
      costPrice: 45.0,
      totalCost: 49.5,
      quantity: 12,
      location: "A1-01",
      glassType: "front",
      barcode: "1000000001",
      lowStockThreshold: 3,
    },
  });

  const glass2 = await prisma.glassItem.create({
    data: {
      partCode: "RW-HYU-002",
      refCode: "DW5678",
      description: "Hyundai Tucson 2020-2025 Rear Windshield",
      dimensions: "1200x700mm",
      color: "Clear",
      costPrice: 38.0,
      totalCost: 42.5,
      quantity: 7,
      location: "A2-03",
      glassType: "rear",
      barcode: "1000000002",
      lowStockThreshold: 2,
    },
  });

  const glass3 = await prisma.glassItem.create({
    data: {
      partCode: "DG-KIA-003",
      refCode: "DW9012",
      description: "Kia Sportage 2019-2024 Front Left Door Glass",
      dimensions: "600x450mm",
      color: "Clear",
      costPrice: 22.0,
      totalCost: 26.5,
      quantity: 2,
      location: "B1-05",
      glassType: "box",
      barcode: "1000000003",
      lowStockThreshold: 3,
    },
  });

  const glass4 = await prisma.glassItem.create({
    data: {
      partCode: "FW-HON-004",
      description: "Honda Civic 2016-2021 Front Windshield",
      dimensions: "1350x780mm",
      color: "Blue tint",
      costPrice: 40.0,
      totalCost: 44.5,
      quantity: 5,
      location: "A1-04",
      glassType: "front",
      barcode: "1000000004",
      lowStockThreshold: 3,
    },
  });

  // ── Vehicles ──
  const v1 = await prisma.vehicle.create({
    data: {
      make: "Toyota",
      model: "Camry",
      yearFrom: 2018,
      yearTo: 2023,
      bodyStyle: "Sedan",
      glass: { create: { glassItemId: glass1.id, position: "windshield" } },
    },
  });

  const v2 = await prisma.vehicle.create({
    data: {
      make: "Hyundai",
      model: "Tucson",
      yearFrom: 2020,
      yearTo: 2025,
      bodyStyle: "SUV",
      glass: { create: { glassItemId: glass2.id, position: "rear" } },
    },
  });

  const v3 = await prisma.vehicle.create({
    data: {
      make: "Kia",
      model: "Sportage",
      yearFrom: 2019,
      yearTo: 2024,
      bodyStyle: "SUV",
      glass: { create: { glassItemId: glass3.id, position: "front_left" } },
    },
  });

  // ── Customers ──
  const cust1 = await prisma.customer.create({
    data: { name: "Mohammad Ali", phone: "+962 79 555 1234", address: "Amman" },
  });

  const cust2 = await prisma.customer.create({
    data: { name: "Sara Hassan", phone: "+962 78 666 5678", address: "Irbid" },
  });

  const cust3 = await prisma.customer.create({
    data: { name: "Khaled Nasser", phone: "+962 77 777 9012" },
  });

  // ── Invoices ──
  const inv1 = await prisma.invoice.create({
    data: {
      number: "INV-00001",
      customerId: cust1.id,
      subtotal: 120,
      totalAmount: 139.2,
      paidAmount: 139.2,
      taxRate: 0,
      taxAmount: 0,
      currency: "USD",
      items: {
        create: {
          glassItemId: glass1.id,
          quantity: 1,
          salePrice: 120,
          total: 120,
        },
      },
      payments: {
        create: { amount: 139.2, note: "Cash payment" },
      },
    },
  });

  const inv2 = await prisma.invoice.create({
    data: {
      number: "INV-00002",
      customerId: cust2.id,
      subtotal: 85,
      totalAmount: 98.6,
      paidAmount: 50,
      taxRate: 0,
      taxAmount: 0,
      currency: "USD",
      items: {
        create: {
          glassItemId: glass2.id,
          quantity: 1,
          salePrice: 85,
          total: 85,
        },
      },
      payments: {
        create: { amount: 50, note: "Partial payment" },
      },
    },
  });

  const inv3 = await prisma.invoice.create({
    data: {
      number: "INV-00003",
      customerId: cust3.id,
      subtotal: 55,
      totalAmount: 55,
      paidAmount: 0,
      taxRate: 0,
      currency: "USD",
      items: {
        create: {
          glassItemId: glass3.id,
          quantity: 1,
          salePrice: 55,
          total: 55,
        },
      },
    },
  });

  // ── Purchase Order ──
  await prisma.purchaseOrder.create({
    data: {
      number: "PO-00001",
      supplierId: supplier1.id,
      status: "received",
      totalCost: 225,
      receivedDate: new Date(),
      items: {
        create: {
          glassItemId: glass1.id,
          quantity: 5,
          unitCost: 45,
          receivedQty: 5,
        },
      },
    },
  });

  // ── Return ──
  await prisma.return.create({
    data: {
      number: "RET-00001",
      invoiceId: inv1.id,
      customerId: cust1.id,
      reason: "defective",
      refundType: "credit",
      refundAmount: 120,
      notes: "Crack found on delivery",
      items: {
        create: {
          glassItemId: glass1.id,
          quantity: 1,
          refundPrice: 120,
        },
      },
    },
  });

  // ── Stock Movements ──
  await prisma.stockMovement.createMany({
    data: [
      { glassItemId: glass1.id, type: "import", quantity: 15, reference: "PO-00001", note: "Initial stock" },
      { glassItemId: glass1.id, type: "sale", quantity: -1, reference: "INV-00001" },
      { glassItemId: glass1.id, type: "return", quantity: 1, reference: "RET-00001" },
      { glassItemId: glass2.id, type: "import", quantity: 8, reference: "manual", note: "Opening stock" },
      { glassItemId: glass2.id, type: "sale", quantity: -1, reference: "INV-00002" },
      { glassItemId: glass3.id, type: "import", quantity: 3, reference: "manual" },
      { glassItemId: glass3.id, type: "sale", quantity: -1, reference: "INV-00003" },
    ],
  });

  // ── Notifications ──
  await prisma.notification.createMany({
    data: [
      {
        type: "low_stock",
        title: "Low Stock Alert",
        message: "Kia Sportage Door Glass (DG-KIA-003) is below threshold (2/3)",
        entityId: glass3.id,
      },
      {
        type: "payment_due",
        title: "Payment Due",
        message: "INV-00002 has 48.60 USD remaining",
        entityId: inv2.id,
      },
    ],
  });

  // ── Quotation ──
  await prisma.quotation.create({
    data: {
      number: "QUO-00001",
      customerId: cust3.id,
      subtotal: 164.5,
      taxRate: 0,
      taxAmount: 0,
      totalAmount: 190.82,
      currency: "USD",
      status: "sent",
      validUntil: new Date(Date.now() + 14 * 86400000),
      items: {
        create: [
          { glassItemId: glass4.id, quantity: 1, salePrice: 95, total: 95 },
          { glassItemId: glass3.id, quantity: 1, salePrice: 69.5, total: 69.5 },
        ],
      },
    },
  });

  console.log("✅ Seed complete!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
