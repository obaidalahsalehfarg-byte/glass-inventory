/**
 * One-time script to retroactively create vehicles and link them
 * to all existing glass items based on their partCode and description.
 * 
 * Run: npx tsx prisma/link-vehicles.ts
 */
import { PrismaClient } from "@prisma/client";
import { extractGlassCode, parseVehicleFromDescription } from "../lib/glass-codes";

const prisma = new PrismaClient();

async function main() {
  const allItems = await prisma.glassItem.findMany();
  console.log(`Found ${allItems.length} glass items`);

  let vehiclesCreated = 0;
  let linksCreated = 0;
  let skipped = 0;

  for (const item of allItems) {
    const vehicleInfo = parseVehicleFromDescription(item.description);
    if (!vehicleInfo || !vehicleInfo.make || !vehicleInfo.model) {
      skipped++;
      continue;
    }

    const { info } = extractGlassCode(item.partCode);
    const position = info?.position || null;

    // Find or create vehicle
    const whereClause: any = {
      make: vehicleInfo.make,
      model: vehicleInfo.model,
    };
    if (vehicleInfo.yearFrom) {
      whereClause.yearFrom = vehicleInfo.yearFrom;
    }

    let vehicle = await prisma.vehicle.findFirst({ where: whereClause });

    if (!vehicle) {
      vehicle = await prisma.vehicle.create({
        data: {
          make: vehicleInfo.make,
          model: vehicleInfo.model,
          yearFrom: vehicleInfo.yearFrom || 0,
          yearTo: vehicleInfo.yearTo || null,
          bodyStyle: vehicleInfo.bodyStyle || null,
        },
      });
      vehiclesCreated++;
    }

    // Link glass to vehicle
    const existingLink = await prisma.vehicleGlass.findUnique({
      where: { vehicleId_glassItemId: { vehicleId: vehicle.id, glassItemId: item.id } },
    });

    if (!existingLink) {
      await prisma.vehicleGlass.create({
        data: {
          vehicleId: vehicle.id,
          glassItemId: item.id,
          position,
        },
      });
      linksCreated++;
    }

    // Also update glassType based on code detection
    const detectedType = info?.glassType;
    if (detectedType && detectedType !== item.glassType) {
      await prisma.glassItem.update({
        where: { id: item.id },
        data: { glassType: detectedType },
      });
    }
  }

  console.log(`\n✅ Done!`);
  console.log(`   Vehicles created: ${vehiclesCreated}`);
  console.log(`   Links created: ${linksCreated}`);
  console.log(`   Skipped (no vehicle info): ${skipped}`);

  // Show summary
  const totalVehicles = await prisma.vehicle.count();
  const totalLinks = await prisma.vehicleGlass.count();
  console.log(`\n📊 Totals:`);
  console.log(`   Vehicles: ${totalVehicles}`);
  console.log(`   Vehicle-Glass links: ${totalLinks}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
