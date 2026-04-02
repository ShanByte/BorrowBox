import { PrismaClient } from "@prisma/client";

import {
  isProtectedKycDocumentNumber,
  protectKycDocumentNumber
} from "../src/utils/kyc-document";

const prisma = new PrismaClient();

async function main() {
  const documents = await prisma.kycDocument.findMany({
    where: {
      NOT: {
        docNumberEncrypted: null
      }
    },
    select: {
      id: true,
      docNumberEncrypted: true
    }
  });

  let updatedCount = 0;

  for (const document of documents) {
    const currentValue = document.docNumberEncrypted;
    if (!currentValue || isProtectedKycDocumentNumber(currentValue)) {
      continue;
    }

    await prisma.kycDocument.update({
      where: {
        id: document.id
      },
      data: {
        docNumberEncrypted: protectKycDocumentNumber(currentValue)
      }
    });

    updatedCount += 1;
  }

  console.log(`Protected ${updatedCount} legacy KYC document number(s).`);
}

main()
  .catch((error) => {
    console.error("Failed to backfill legacy KYC document numbers.", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
