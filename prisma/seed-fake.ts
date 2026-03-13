import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

const MAKES = ["Toyota", "Honda", "Nissan", "Hyundai", "Kia", "BMW", "Mercedes", "Audi", "Volkswagen", "Ford", "Chevrolet", "Mazda", "Subaru", "Mitsubishi", "Suzuki", "Lexus", "Jeep", "Land Rover", "Porsche", "Peugeot"];
const MODELS: Record<string, string[]> = {
  Toyota: ["Camry", "Corolla", "RAV4", "Hilux", "Land Cruiser", "Yaris", "Prius", "Fortuner", "Avalon", "Supra"],
  Honda: ["Civic", "Accord", "CR-V", "HR-V", "City", "Jazz", "Pilot", "Odyssey"],
  Nissan: ["Altima", "Sentra", "Pathfinder", "X-Trail", "Patrol", "Maxima", "Sunny", "Kicks"],
  Hyundai: ["Elantra", "Sonata", "Tucson", "Santa Fe", "Accent", "Kona", "Creta", "Palisade"],
  Kia: ["Optima", "Sportage", "Sorento", "Cerato", "Picanto", "Seltos", "Carnival"],
  BMW: ["3 Series", "5 Series", "X3", "X5", "X1", "7 Series", "X6", "4 Series"],
  Mercedes: ["C-Class", "E-Class", "GLC", "GLE", "A-Class", "S-Class", "GLA"],
  Audi: ["A4", "A6", "Q5", "Q7", "A3", "Q3", "A8", "Q8"],
  Volkswagen: ["Golf", "Passat", "Tiguan", "Polo", "Jetta", "Touareg", "T-Roc"],
  Ford: ["Focus", "Fusion", "Explorer", "Escape", "F-150", "Mustang", "Edge"],
  Chevrolet: ["Malibu", "Cruze", "Equinox", "Tahoe", "Silverado", "Camaro"],
  Mazda: ["3", "6", "CX-5", "CX-3", "CX-9", "MX-5"],
  Subaru: ["Impreza", "Outback", "Forester", "XV", "Legacy", "WRX"],
  Mitsubishi: ["Lancer", "Outlander", "Pajero", "ASX", "Eclipse Cross"],
  Suzuki: ["Swift", "Vitara", "Jimny", "S-Cross", "Baleno"],
  Lexus: ["IS", "ES", "RX", "NX", "GX", "LX", "LS"],
  Jeep: ["Wrangler", "Grand Cherokee", "Cherokee", "Compass", "Renegade"],
  "Land Rover": ["Range Rover", "Discovery", "Defender", "Evoque", "Sport"],
  Porsche: ["Cayenne", "Macan", "Panamera", "911", "Taycan"],
  Peugeot: ["208", "308", "3008", "5008", "508", "2008"],
};
const BODY_STYLES = ["Sedan", "SUV", "Hatchback", "Coupe", "Wagon", "Pickup", "Van"];
const COLORS = ["Clear", "Green", "Bronze", "Blue", "Gray", "Privacy", "Solar", "Acoustic"];
const GLASS_TYPES = ["front", "rear", "box"];
const GLASS_CODES = ["FW", "RW", "FD/LH", "FD/RH", "RD/LH", "RD/RH", "LFW", "SW/LH", "SW/RH", "VFD/LH", "VFD/RH", "RQ/LH", "RQ/RH", "SR"];
const POSITIONS = ["windshield", "rear", "front_left", "front_right", "rear_left", "rear_right", "quarter_left", "quarter_right"];

function rand(min: number, max: number) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function pick<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }

async function main() {
  console.log("🚀 Seeding fake data...");

  // Create Suppliers
  const supplierData = [
    { name: "Benson Auto Glass", contactPerson: "James Chen", phone: "+86-755-1234567", email: "sales@benson.cn", country: "China", paymentTerms: "Net 30", shippingCost: 4.5 },
    { name: "Xinyi Glass Holdings", contactPerson: "Li Wei", phone: "+86-755-9876543", email: "export@xinyi.com", country: "China", paymentTerms: "Net 45", shippingCost: 5.0 },
    { name: "AGC Automotive", contactPerson: "Takeshi Honda", phone: "+81-3-55556666", email: "orders@agc.co.jp", country: "Japan", paymentTerms: "Net 30", shippingCost: 6.0 },
    { name: "Fuyao Glass", contactPerson: "Wang Ming", phone: "+86-591-8888888", email: "sales@fuyao.com", country: "China", paymentTerms: "Net 60", shippingCost: 4.0 },
    { name: "Saint-Gobain Sekurit", contactPerson: "Pierre Dupont", phone: "+33-1-44556677", email: "auto@saint-gobain.fr", country: "France", paymentTerms: "Net 30", shippingCost: 7.5 },
  ];
  const suppliers = [];
  for (const s of supplierData) {
    suppliers.push(await prisma.supplier.create({ data: s }));
  }
  console.log(`✅ ${suppliers.length} suppliers created`);

  // Create Customers
  const customerNames = [
    "Ahmad Al-Masri", "Mohammad Khalil", "Omar Haddad", "Khaled Nasser", "Yousef Saleh",
    "Ali Hassan", "Ibrahim Mansour", "Sami Darwish", "Fadi Bishara", "Nabil Awad",
    "Rami Qasem", "Tariq Issa", "Waleed Hamdan", "Ziad Khoury", "Mazen Abu-Ghazaleh",
    "Saeed Al-Rashid", "Bassam Tabari", "Jamal Othman", "Hani Sabbagh", "Nasser Jarrar",
    "Mahmoud Zahran", "Adel Barakat", "Hisham Farah", "Karim Nassar", "Mohannad Jaber",
    "Rania Khalil", "Layla Hassan", "Dina Mansour", "Lina Haddad", "Noor Saleh",
  ];
  const customers = [];
  for (const name of customerNames) {
    customers.push(await prisma.customer.create({
      data: {
        name,
        phone: `059${rand(1000000, 9999999)}`,
        address: pick(["Ramallah", "Nablus", "Hebron", "Jenin", "Bethlehem", "Tulkarem", "Jericho", "Qalqilya"]),
      },
    }));
  }
  console.log(`✅ ${customers.length} customers created`);

  // Create 500 glass items — mix of out of stock and low stock
  const glassItems = [];
  let outCount = 0, lowCount = 0;
  for (let i = 0; i < 500; i++) {
    const make = pick(MAKES);
    const model = pick(MODELS[make] || ["Unknown"]);
    const yearFrom = rand(2000, 2024);
    const yearTo = yearFrom + rand(2, 8);
    const code = pick(GLASS_CODES);
    const color = pick(COLORS);
    const costPrice = parseFloat((rand(15, 120) + Math.random()).toFixed(2));
    const totalCost = parseFloat((costPrice + 4.5).toFixed(2));
    const glassType = code.includes("FW") || code.includes("LFW") ? "front" : code.includes("RW") ? "rear" : "box";

    // 60% out of stock (0), 40% low stock (1-2)
    let quantity: number;
    if (i < 300) {
      quantity = 0; // out of stock
      outCount++;
    } else {
      quantity = rand(1, 2); // low stock
      lowCount++;
    }

    const partCode = `${make.substring(0, 3).toUpperCase()}-${model.replace(/\s/g, "").substring(0, 4).toUpperCase()}-${String(yearFrom).slice(2)}${String(yearTo).slice(2)} ${code}/${color.charAt(0)}`;

    glassItems.push(await prisma.glassItem.create({
      data: {
        partCode,
        description: `${make} ${model} ${yearFrom}-${yearTo > 2025 ? "" : yearTo} ${code} ${color}`,
        color,
        costPrice,
        totalCost,
        quantity,
        glassType,
        lowStockThreshold: 2,
        dimensions: `${rand(60, 160)}x${rand(30, 100)}cm`,
        location: `R${rand(1, 12)}-S${rand(1, 8)}`,
      },
    }));
  }
  console.log(`✅ 500 glass items created (${outCount} out of stock, ${lowCount} low stock)`);

  // Create Vehicles and link glass
  const vehicles = [];
  const usedCombos = new Set<string>();
  for (let i = 0; i < 80; i++) {
    const make = pick(MAKES);
    const model = pick(MODELS[make] || ["Unknown"]);
    const key = `${make}-${model}`;
    if (usedCombos.has(key)) continue;
    usedCombos.add(key);
    const yearFrom = rand(2005, 2022);
    const yearTo = yearFrom + rand(3, 7);
    const bodyStyle = pick(BODY_STYLES);

    const v = await prisma.vehicle.create({
      data: { make, model, yearFrom, yearTo: yearTo > 2025 ? null : yearTo, bodyStyle },
    });
    vehicles.push(v);

    // Link some glass items to this vehicle
    const matching = glassItems.filter(g => g.description.includes(make) && g.description.includes(model));
    for (const g of matching.slice(0, 6)) {
      const pos = pick(POSITIONS);
      try {
        await prisma.vehicleGlass.create({ data: { vehicleId: v.id, glassItemId: g.id, position: pos } });
      } catch {}
    }
  }
  console.log(`✅ ${vehicles.length} vehicles created with glass links`);

  // Create Invoices (50 invoices with varying payment status)
  for (let i = 0; i < 50; i++) {
    const customer = pick(customers);
    const numItems = rand(1, 4);
    const invoiceItems: any[] = [];
    let subtotal = 0;

    // Pick random glass items that have stock (low stock ones)
    const availableGlass = glassItems.filter(g => g.quantity > 0);
    for (let j = 0; j < numItems && j < availableGlass.length; j++) {
      const glass = pick(availableGlass);
      const salePrice = parseFloat((glass.totalCost * (1 + rand(30, 80) / 100)).toFixed(2));
      const qty = 1;
      subtotal += salePrice * qty;
      invoiceItems.push({ glassItemId: glass.id, quantity: qty, salePrice, total: salePrice * qty, discountPct: 0 });
    }

    if (invoiceItems.length === 0) continue;

    const taxRate = 0;
    const taxAmount = 0;
    const totalAmount = subtotal;

    // Payment status: 40% fully paid, 30% partial, 30% unpaid
    let paidAmount = 0;
    const r = Math.random();
    if (r < 0.4) paidAmount = totalAmount;
    else if (r < 0.7) paidAmount = parseFloat((totalAmount * (rand(20, 80) / 100)).toFixed(2));

    const daysAgo = rand(0, 90);
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);

    const count = await prisma.invoice.count();
    const invoice = await prisma.invoice.create({
      data: {
        number: `INV-${String(count + 1).padStart(5, "0")}`,
        customerId: customer.id,
        date,
        subtotal,
        taxRate,
        taxAmount,
        totalAmount,
        paidAmount,
        items: { create: invoiceItems },
        ...(paidAmount > 0 ? {
          payments: {
            create: [{
              amount: paidAmount,
              note: paidAmount >= totalAmount ? "Full payment" : "Partial payment",
            }],
          },
        } : {}),
      },
    });
  }
  console.log(`✅ 50 invoices created`);

  // Create some notifications
  const notifTypes = [
    { type: "low_stock", title: "Low Stock Alert", message: "Multiple items are running low" },
    { type: "payment_due", title: "Payment Overdue", message: "Several invoices have unpaid balances" },
    { type: "po_received", title: "Order Shipped", message: "Benson Auto Glass shipment on the way" },
  ];
  for (const n of notifTypes) {
    await prisma.notification.create({ data: { ...n, read: false } });
  }
  console.log(`✅ Notifications created`);

  console.log("\n🎉 All fake data seeded successfully!");
  console.log("   - 5 suppliers");
  console.log("   - 30 customers");
  console.log("   - 500 glass items (300 out of stock, 200 low stock)");
  console.log(`   - ${vehicles.length} vehicles`);
  console.log("   - 50 invoices");
}

main().catch(console.error).finally(() => prisma.$disconnect());
