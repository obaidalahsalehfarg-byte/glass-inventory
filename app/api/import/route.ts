import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, logStockMovement } from "@/lib/audit";
import { checkLowStock } from "@/lib/notifications";
import { getSession } from "@/lib/auth";
import { extractGlassCode, parseVehicleFromDescription, detectGlassTypeFromCode } from "@/lib/glass-codes";
import { generateGlassMap, getCarImageUrl } from "@/lib/ai-glass-map";
import * as XLSX from "xlsx";

const SHIPPING = 4.5;

// Detect if this is a Benson supplier file (CI/PL sheets with specific header layout)
function isBensonFormat(wb: XLSX.WorkBook): boolean {
  const sheetNames = wb.SheetNames.map(s => s.toUpperCase());
  if (sheetNames.includes("CI") || sheetNames.includes("PL")) {
    for (const name of wb.SheetNames) {
      const ws = wb.Sheets[name];
      const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
      for (let i = 0; i < Math.min(5, rows.length); i++) {
        const cell = String(rows[i][0] || "").toLowerCase();
        if (cell.includes("benson") || cell.includes("xinyi")) return true;
      }
    }
  }
  return false;
}

/**
 * Auto-create or find a vehicle from description, and link it to the glass item.
 * Returns the vehicle ID if created/found, null otherwise.
 */
async function autoLinkVehicle(glassItemId: string, partCode: string, description: string): Promise<string | null> {
  try {
    const vehicleInfo = parseVehicleFromDescription(description);
    if (!vehicleInfo || !vehicleInfo.make || !vehicleInfo.model) return null;

    const { code, info } = extractGlassCode(partCode);
    const position = info?.position || null;

    // Find or create the vehicle
    // Match by make + model + yearFrom (unique enough to avoid duplicates)
    const whereClause: any = {
      make: vehicleInfo.make,
      model: vehicleInfo.model,
    };
    if (vehicleInfo.yearFrom) {
      whereClause.yearFrom = vehicleInfo.yearFrom;
    }

    let vehicle = await prisma.vehicle.findFirst({ where: whereClause });

    if (!vehicle) {
      // 🤖 AI: Auto-generate glass map + car image for new vehicle
      const glassMapConfig = generateGlassMap(vehicleInfo.make, vehicleInfo.model, vehicleInfo.bodyStyle || null);
      const imageUrl = getCarImageUrl(vehicleInfo.make, vehicleInfo.model, vehicleInfo.yearFrom || 2020);

      vehicle = await prisma.vehicle.create({
        data: {
          make: vehicleInfo.make,
          model: vehicleInfo.model,
          yearFrom: vehicleInfo.yearFrom || 0,
          yearTo: vehicleInfo.yearTo || null,
          bodyStyle: vehicleInfo.bodyStyle || null,
          glassMapConfig: JSON.stringify(glassMapConfig),
          imageUrl,
        },
      });
    }

    // Link glass item to vehicle (skip if already linked)
    const existingLink = await prisma.vehicleGlass.findUnique({
      where: { vehicleId_glassItemId: { vehicleId: vehicle.id, glassItemId } },
    });

    if (!existingLink) {
      await prisma.vehicleGlass.create({
        data: {
          vehicleId: vehicle.id,
          glassItemId,
          position,
        },
      });
    } else if (position && !existingLink.position) {
      // Update position if it was missing
      await prisma.vehicleGlass.update({
        where: { id: existingLink.id },
        data: { position },
      });
    }

    return vehicle.id;
  } catch (e) {
    console.error("Auto-link vehicle error:", e);
    return null;
  }
}

// Parse Benson supplier file (CI sheet)
async function importBensonFile(
  wb: XLSX.WorkBook,
  fileName: string,
  userId?: string
): Promise<{ imported: number; updated: number; debugRows: any[]; itemIds: string[] }> {
  let totalImported = 0;
  let totalUpdated = 0;
  const debugRows: any[] = [];
  const itemIds: string[] = [];

  const ciSheet = wb.SheetNames.find(s => s.toUpperCase() === "CI");
  if (!ciSheet) {
    return { imported: 0, updated: 0, debugRows: [{ error: "No CI sheet found" }], itemIds: [] };
  }

  const ws = wb.Sheets[ciSheet];
  const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
  debugRows.push({ sheet: ciSheet, sample: rows.slice(0, 5), format: "benson" });

  let headerRow = -1;
  for (let i = 0; i < Math.min(20, rows.length); i++) {
    const row = rows[i];
    const joined = row.map((c: any) => String(c).toUpperCase()).join(" ");
    if (joined.includes("BENSON MODEL") || (joined.includes("S/N") && joined.includes("QTY"))) {
      headerRow = i;
      break;
    }
  }

  if (headerRow === -1) {
    return { imported: 0, updated: 0, debugRows: [{ error: "Could not find header row in CI sheet" }], itemIds: [] };
  }

  const supplierRef = fileName;
  const startRow = headerRow + 2;

  for (let i = startRow; i < rows.length; i++) {
    const row = rows[i];
    const sn = row[0];
    const partCode = String(row[1] || "").trim();
    const description = String(row[2] || "").trim();
    const color = String(row[3] || "").trim();
    const dimensions = String(row[4] || "").trim();
    const quantity = parseInt(row[5]) || 0;
    const unitPrice = parseFloat(row[6]) || 0;

    if (!partCode && !description) continue;
    if (String(sn).toUpperCase().includes("TOTAL") || description.toUpperCase().includes("TOTAL")) break;
    if (typeof sn !== "number" && !parseInt(sn)) continue;

    const costPrice = unitPrice;
    const totalCost = unitPrice + SHIPPING;
    const glassType = detectGlassTypeFromCode(partCode);

    const existing = await prisma.glassItem.findFirst({ where: { partCode } });

    if (existing) {
      const oldQty = existing.quantity;
      const newQty = existing.quantity + quantity;
      await prisma.glassItem.update({
        where: { id: existing.id },
        data: { description, dimensions, color, costPrice, totalCost, quantity: newQty, glassType },
      });
      itemIds.push(existing.id);
      if (quantity > 0) {
        await logStockMovement({
          glassItemId: existing.id, type: "po_received", quantity,
          reference: supplierRef, note: `Benson import: +${quantity} (was ${oldQty}, now ${newQty})`,
        });
      }
      await checkLowStock(existing.id);
      // Auto-link vehicle
      await autoLinkVehicle(existing.id, partCode, description);
      totalUpdated++;
    } else {
      const created = await prisma.glassItem.create({
        data: { partCode, description, dimensions, color, costPrice, totalCost, quantity, glassType },
      });
      itemIds.push(created.id);
      if (quantity > 0) {
        await logStockMovement({
          glassItemId: created.id, type: "import", quantity,
          reference: supplierRef, note: `Benson import: +${quantity}`,
        });
      }
      // Auto-link vehicle
      await autoLinkVehicle(created.id, partCode, description);
      totalImported++;
    }
  }

  return { imported: totalImported, updated: totalUpdated, debugRows, itemIds };
}

// ── GET: List all import batches ─────────────────────────────────────
export async function GET() {
  try {
    const batches = await prisma.importBatch.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(batches);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

// ── POST: Import file ────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
  const session = await getSession();
  const formData = await req.formData();
  const file = formData.get("file") as File;
  const glassType = formData.get("glassType") as string || "front";

  if (!file) return NextResponse.json({ error: "No file" }, { status: 400 });

  const buffer = Buffer.from(await file.arrayBuffer());
  const isCSV = file.name.toLowerCase().endsWith(".csv");
  const wb = isCSV ? XLSX.read(buffer, { type: "buffer", raw: false }) : XLSX.read(buffer, { type: "buffer" });

  // Auto-detect Benson supplier format
  if (isBensonFormat(wb)) {
    const result = await importBensonFile(wb, file.name, session?.id);

    // Save import batch
    await prisma.importBatch.create({
      data: {
        fileName: file.name,
        format: "benson",
        importedCount: result.imported,
        updatedCount: result.updated,
        itemIds: JSON.stringify(result.itemIds),
        userId: session?.id,
      },
    });

    await logAudit({
      action: "import", entity: "glassItem",
      after: { imported: result.imported, updated: result.updated, fileName: file.name, format: "benson" },
      userId: session?.id,
    });

    // Count vehicles created during this import
    const vehicleCount = await prisma.vehicle.count();

    return NextResponse.json({
      imported: result.imported, updated: result.updated,
      vehiclesLinked: vehicleCount,
      format: "benson", debug: result.debugRows,
    });
  }

  // Legacy/generic format
  let totalImported = 0;
  let totalUpdated = 0;
  const debugRows: any[] = [];
  const itemIds: string[] = [];

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
    debugRows.push({ sheet: sheetName, sample: rows.slice(0, 3) });

    let startRow = 1;
    for (let r = 0; r < Math.min(5, rows.length); r++) {
      if (rows[r].some((cell: any) => String(cell).trim() !== "")) { startRow = r + 1; break; }
    }

    for (let i = startRow; i < rows.length; i++) {
      const row = rows[i];
      const partCode = String(row[0] || "").trim();
      const refCode = String(row[1] || "").trim();
      const description = String(row[2] || "").trim();
      const dimensions = String(row[3] || "").trim();
      const color = String(row[7] || "").trim();
      const costPrice = parseFloat(row[8]) || 0;
      const quantity = parseInt(row[9]) || 0;
      const location = String(row[10] || "").trim();

      if (!partCode && !description) continue;

      const totalCost = costPrice + SHIPPING;

      let type = glassType;
      const sLower = sheetName.toLowerCase();
      if (sLower.includes("خلف") || sLower.includes("rear")) type = "rear";
      else if (sLower.includes("امام") || sLower.includes("front")) type = "front";
      else if (sLower.includes("صند") || sLower.includes("box")) type = "box";

      const existing = await prisma.glassItem.findFirst({ where: { partCode, glassType: type } });

      // Use glass code detection for more accurate type if available
      const detectedType = detectGlassTypeFromCode(partCode);
      const finalType = detectedType || type;

      if (existing) {
        const oldQty = existing.quantity;
        await prisma.glassItem.update({
          where: { id: existing.id },
          data: { refCode, description, dimensions, color, costPrice, totalCost, quantity, location, glassType: finalType },
        });
        itemIds.push(existing.id);
        if (quantity !== oldQty) {
          await logStockMovement({
            glassItemId: existing.id, type: "import",
            quantity: quantity - oldQty, reference: file.name,
            note: `Import update: ${oldQty} → ${quantity}`,
          });
        }
        await checkLowStock(existing.id);
        // Auto-create vehicle and link
        await autoLinkVehicle(existing.id, partCode, description);
        totalUpdated++;
      } else {
        const created = await prisma.glassItem.create({
          data: { partCode, refCode, description, dimensions, color, costPrice, totalCost, quantity, location, glassType: finalType },
        });
        itemIds.push(created.id);
        if (quantity > 0) {
          await logStockMovement({
            glassItemId: created.id, type: "import", quantity,
            reference: file.name, note: `Initial import: +${quantity}`,
          });
        }
        // Auto-create vehicle and link
        await autoLinkVehicle(created.id, partCode, description);
        totalImported++;
      }
    }
  }

  // Save import batch
  await prisma.importBatch.create({
    data: {
      fileName: file.name,
      format: "legacy",
      importedCount: totalImported,
      updatedCount: totalUpdated,
      itemIds: JSON.stringify(itemIds),
      userId: session?.id,
    },
  });

  await logAudit({
    action: "import", entity: "glassItem",
    after: { imported: totalImported, updated: totalUpdated, fileName: file.name },
    userId: session?.id,
  });

  // Count vehicles created during this import
  const vehicleCount = await prisma.vehicle.count();

  return NextResponse.json({ imported: totalImported, updated: totalUpdated, vehiclesLinked: vehicleCount, debug: debugRows });
  } catch (e: any) {
    console.error("Import error:", e);
    return NextResponse.json({ error: e.message || "Import failed" }, { status: 500 });
  }
}
