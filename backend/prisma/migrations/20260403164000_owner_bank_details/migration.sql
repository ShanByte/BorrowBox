CREATE TABLE "OwnerBankDetail" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accountHolderName" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "ifscCode" TEXT NOT NULL,
    "branchName" TEXT,
    "upiId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OwnerBankDetail_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OwnerBankDetail_userId_key" ON "OwnerBankDetail"("userId");

ALTER TABLE "OwnerBankDetail"
ADD CONSTRAINT "OwnerBankDetail_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
