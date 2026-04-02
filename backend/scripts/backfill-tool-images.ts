import { PrismaClient } from "@prisma/client";

import { SEEDED_TOOL_PRIMARY_IMAGE_URLS } from "../src/utils/seed-tool-images";

const prisma = new PrismaClient();

async function main() {
  const toolNames = Object.keys(SEEDED_TOOL_PRIMARY_IMAGE_URLS);
  const tools = await prisma.tool.findMany({
    where: {
      name: {
        in: toolNames
      }
    },
    select: {
      id: true,
      name: true
    }
  });

  let updatedCount = 0;

  for (const tool of tools) {
    const primaryImageUrl = SEEDED_TOOL_PRIMARY_IMAGE_URLS[tool.name];

    if (!primaryImageUrl) {
      continue;
    }

    await prisma.$transaction(async (tx) => {
      await tx.toolImage.deleteMany({
        where: {
          toolId: tool.id
        }
      });

      await tx.toolImage.create({
        data: {
          toolId: tool.id,
          url: primaryImageUrl,
          isPrimary: true,
          orderIndex: 0
        }
      });
    });

    updatedCount += 1;
  }

  console.log(`Backfilled marketplace images for ${updatedCount} seeded tool listing(s).`);
}

main()
  .catch((error) => {
    console.error("Failed to backfill seeded tool images.", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
