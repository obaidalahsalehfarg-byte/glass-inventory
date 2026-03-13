import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, logStockMovement } from "@/lib/audit";
import { getSession } from "@/lib/auth";

// ── DELETE: Remove all items from an import batch ────────────────────
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    const { id } = await params;

    const batch = await prisma.importBatch.findUnique({ where: { id } });
    if (!batch) {
      return NextResponse.json({ error: "Import batch not found" }, { status: 404 });
    }

    const itemIds: string[] = JSON.parse(batch.itemIds || "[]");
    let deletedCount = 0;
    let skippedCount = 0;
    const skippedItems: string[] = [];

    // Step 1: Collect all vehicle IDs linked to these glass items BEFORE deleting
    const vehicleIdsToDelete = new Set<string>();
    for (const itemId of itemIds) {
      const links = await prisma.vehicleGlass.findMany({
        where: { glassItemId: itemId },
        select: { vehicleId: true },
      });
      links.forEach(l => vehicleIdsToDelete.add(l.vehicleId));
    }

    // Step 2: Delete glass items
    for (const itemId of itemIds) {
      const item = await prisma.glassItem.findUnique({
        where: { id: itemId },
        include: {
          invoiceItems: { take: 1 },
          returnItems: { take: 1 },
          purchaseOrderItems: { take: 1 },
          quotationItems: { take: 1 },
        },
      });

      if (!item) continue;

      const isUsed =
        item.invoiceItems.length > 0 ||
        item.returnItems.length > 0 ||
        item.purchaseOrderItems.length > 0 ||
        item.quotationItems.length > 0;

      if (isUsed) {
        skippedCount++;
        skippedItems.push(`${item.partCode} (${item.description})`);
        continue;
      }

      await prisma.stockMovement.deleteMany({ where: { glassItemId: itemId } });
      await prisma.vehicleGlass.deleteMany({ where: { glassItemId: itemId } });
      await prisma.glassItem.delete({ where: { id: itemId } });
      deletedCount++;
    }

    // Step 3: Delete all vehicles that were linked to the deleted glass items
    // (only if they have no remaining glass links from other imports)
    let vehiclesDeleted = 0;
    for (const vehicleId of vehicleIdsToDelete) {
      const remainingLinks = await prisma.vehicleGlass.count({ where: { vehicleId } });
      if (remainingLinks === 0) {
        await prisma.vehicle.delete({ where: { id: vehicleId } });
        vehiclesDeleted++;
      }
    }

    await prisma.importBatch.delete({ where: { id } });

    await logAudit({
      action: "delete",
      entity: "importBatch",
      entityId: id,
      before: { fileName: batch.fileName, importedCount: batch.importedCount, updatedCount: batch.updatedCount },
      after: { deletedCount, skippedCount, skippedItems, vehiclesDeleted },
      note: `Deleted import batch: ${batch.fileName}`,
      userId: session?.id,
    });

    return NextResponse.json({
      success: true,
      deletedCount,
      skippedCount,
      skippedItems,
      vehiclesDeleted,
      message: skippedCount > 0
        ? `Deleted ${deletedCount} items & ${vehiclesDeleted} vehicles. ${skippedCount} items skipped (used in invoices/orders).`
        : `Successfully deleted ${deletedCount} items & ${vehiclesDeleted} vehicles from import "${batch.fileName}".`,
    });
  } catch (e: any) {
    console.error("Import batch delete error:", e);
    return NextResponse.json({ error: e.message || "Delete failed" }, { status: 500 });
  }
}
