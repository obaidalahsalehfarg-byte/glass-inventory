// Run: npx tsx prisma/generate-ai-maps.ts
// Generates AI glass maps and car images for all existing vehicles

import { PrismaClient } from "@prisma/client";
import { generateGlassMap, getCarImageUrl } from "../lib/ai-glass-map";

const prisma = new PrismaClient();

async function main() {
  const vehicles = await prisma.vehicle.findMany();
  console.log(`Found ${vehicles.length} vehicles`);

  let updated = 0;
  for (const v of vehicles) {
    if (v.glassMapConfig && v.imageUrl) {
      console.log(`  ✓ ${v.make} ${v.model} — already has AI map`);
      continue;
    }

    const config = generateGlassMap(v.make, v.model, v.bodyStyle);
    const imageUrl = getCarImageUrl(v.make, v.model, v.yearFrom);

    await prisma.vehicle.update({
      where: { id: v.id },
      data: {
        glassMapConfig: JSON.stringify(config),
        imageUrl,
      },
    });

    console.log(`  🤖 ${v.make} ${v.model} → ${config.bodyType} ${config.doors}D (${config.pieces.length} zones) + image`);
    updated++;
  }

  console.log(`\nDone! Updated ${updated} vehicles with AI glass maps.`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
