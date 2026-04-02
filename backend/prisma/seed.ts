import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import { createHash } from "crypto";

import { protectKycDocumentNumber } from "../src/utils/kyc-document";

const prisma = new PrismaClient();

const BCRYPT_COST = 12;
const TEST_PASSWORD = "Test@1234";

function hashOtp(otp: string): string {
  return createHash("sha256").update(otp).digest("hex");
}

async function ensureRole(userId: string, role: "ADMIN" | "OWNER" | "RENTER" | "DELIVERY_AGENT") {
  const exists = await prisma.userRole.findFirst({
    where: { userId, role, isActive: true }
  });
  if (!exists) {
    await prisma.userRole.create({
      data: { userId, role }
    });
  }
}

async function ensureTool(input: {
  ownerId: string;
  categoryId: string;
  name: string;
  description: string;
  priceHourly: number;
  priceDaily: number;
  securityDeposit: number;
  addressText: string;
  city: string;
  pincode: string;
  latitude: number;
  longitude: number;
  approvalStatus: "APPROVED";
}) {
  const existing = await prisma.tool.findFirst({
    where: {
      ownerId: input.ownerId,
      name: input.name,
      deletedAt: null
    }
  });

  if (existing) {
    return prisma.tool.update({
      where: { id: existing.id },
      data: input
    });
  }

  return prisma.tool.create({
    data: input
  });
}

async function ensurePrimaryImage(toolId: string, url: string) {
  const existing = await prisma.toolImage.findFirst({
    where: { toolId, isPrimary: true }
  });

  if (existing) {
    return prisma.toolImage.update({
      where: { id: existing.id },
      data: {
        url,
        orderIndex: 0
      }
    });
  }

  return prisma.toolImage.create({
    data: {
      toolId,
      url,
      isPrimary: true
    }
  });
}

async function ensureOrder(
  match: {
    renterId: string;
    ownerId: string;
    toolId: string;
    status: "ACTIVE" | "COMPLETED" | "CONFIRMED";
  },
  data: {
    renterId: string;
    ownerId: string;
    toolId: string;
    startDatetime: Date;
    endDatetime: Date;
    actualReturnDatetime?: Date;
    deliveryAddress: string;
    deliveryLat: number;
    deliveryLng: number;
    toolPrice: number;
    deliveryCharge: number;
    platformFeeRenter: number;
    platformFeeOwner: number;
    securityDeposit: number;
    totalAmount: number;
    status: "ACTIVE" | "COMPLETED" | "CONFIRMED";
  }
) {
  const existing = await prisma.order.findFirst({
    where: match
  });

  if (existing) {
    return prisma.order.update({
      where: { id: existing.id },
      data
    });
  }

  return prisma.order.create({
    data
  });
}

async function ensureApprovedKyc(input: {
  userId: string;
  docType: "AADHAAR" | "PAN" | "DRIVING_LICENSE" | "PASSPORT";
  frontUrl: string;
  backUrl?: string;
  selfieUrl?: string;
}) {
  const existing = await prisma.kycDocument.findFirst({
    where: {
      userId: input.userId,
      status: "APPROVED"
    }
  });

  if (existing) {
    return prisma.kycDocument.update({
      where: { id: existing.id },
      data: {
        docType: input.docType,
        frontUrl: input.frontUrl,
        backUrl: input.backUrl,
        selfieUrl: input.selfieUrl,
        status: "APPROVED",
        reviewedAt: new Date(),
        rejectionReason: null
      }
    });
  }

  return prisma.kycDocument.create({
    data: {
      userId: input.userId,
      docType: input.docType,
      docNumberEncrypted: protectKycDocumentNumber(
        `${input.docType}-DEMO-${input.userId.slice(0, 6)}`
      ),
      frontUrl: input.frontUrl,
      backUrl: input.backUrl,
      selfieUrl: input.selfieUrl,
      status: "APPROVED",
      reviewedAt: new Date()
    }
  });
}

async function main() {
  const passwordHash = await bcrypt.hash(TEST_PASSWORD, BCRYPT_COST);

  // 1 Admin user
  const admin = await prisma.user.upsert({
    where: { email: "admin@borrowbox.com" },
    update: {},
    create: {
      email: "admin@borrowbox.com",
      phone: "+919876543201",
      passwordHash,
      name: "Admin User",
      isEmailVerified: true,
      isPhoneVerified: true
    }
  });
  await ensureRole(admin.id, "ADMIN");

  // 2 Owner users
  const owner1 = await prisma.user.upsert({
    where: { email: "owner1@borrowbox.com" },
    update: {},
    create: {
      email: "owner1@borrowbox.com",
      phone: "+919876543202",
      passwordHash,
      name: "Owner One",
      isEmailVerified: true,
      isPhoneVerified: true
    }
  });
  await ensureRole(owner1.id, "OWNER");

  const owner2 = await prisma.user.upsert({
    where: { email: "owner2@borrowbox.com" },
    update: {},
    create: {
      email: "owner2@borrowbox.com",
      phone: "+919876543203",
      passwordHash,
      name: "Owner Two",
      isEmailVerified: true,
      isPhoneVerified: true
    }
  });
  await ensureRole(owner2.id, "OWNER");

  // 3 Renter users
  const renter1 = await prisma.user.upsert({
    where: { email: "renter1@borrowbox.com" },
    update: {},
    create: {
      email: "renter1@borrowbox.com",
      phone: "+919876543204",
      passwordHash,
      name: "Renter One",
      isEmailVerified: true,
      isPhoneVerified: true
    }
  });
  await ensureRole(renter1.id, "RENTER");

  const renter2 = await prisma.user.upsert({
    where: { email: "renter2@borrowbox.com" },
    update: {},
    create: {
      email: "renter2@borrowbox.com",
      phone: "+919876543205",
      passwordHash,
      name: "Renter Two",
      isEmailVerified: true,
      isPhoneVerified: true
    }
  });
  await ensureRole(renter2.id, "RENTER");

  const renter3 = await prisma.user.upsert({
    where: { email: "renter3@borrowbox.com" },
    update: {},
    create: {
      email: "renter3@borrowbox.com",
      phone: "+919876543206",
      passwordHash,
      name: "Renter Three",
      isEmailVerified: true,
      isPhoneVerified: true
    }
  });
  await ensureRole(renter3.id, "RENTER");

  // 1 Delivery agent
  const deliveryAgent = await prisma.user.upsert({
    where: { email: "delivery@borrowbox.com" },
    update: {
      isEmailVerified: true,
      isPhoneVerified: true,
      isDeliveryOnline: true,
      deliveryVehicleLabel: "Cargo Bike",
      deliveryCoverageKm: 18,
      deliveryCurrentLat: 18.5264,
      deliveryCurrentLng: 73.8597,
      deliveryLastSeenAt: new Date()
    },
    create: {
      email: "delivery@borrowbox.com",
      phone: "+919876543207",
      passwordHash,
      name: "Delivery Agent",
      isEmailVerified: true,
      isPhoneVerified: true,
      isDeliveryOnline: true,
      deliveryVehicleLabel: "Cargo Bike",
      deliveryCoverageKm: 18,
      deliveryCurrentLat: 18.5264,
      deliveryCurrentLng: 73.8597,
      deliveryLastSeenAt: new Date()
    }
  });
  await ensureRole(deliveryAgent.id, "DELIVERY_AGENT");

  await ensureApprovedKyc({
    userId: renter1.id,
    docType: "AADHAAR",
    frontUrl: "https://placehold.co/600x380?text=Renter1+KYC+Front",
    backUrl: "https://placehold.co/600x380?text=Renter1+KYC+Back",
    selfieUrl: "https://placehold.co/600x380?text=Renter1+Selfie"
  });

  await ensureApprovedKyc({
    userId: renter2.id,
    docType: "PAN",
    frontUrl: "https://placehold.co/600x380?text=Renter2+KYC+Front",
    selfieUrl: "https://placehold.co/600x380?text=Renter2+Selfie"
  });

  await ensureApprovedKyc({
    userId: deliveryAgent.id,
    docType: "DRIVING_LICENSE",
    frontUrl: "https://placehold.co/600x380?text=Delivery+License+Front",
    backUrl: "https://placehold.co/600x380?text=Delivery+License+Back",
    selfieUrl: "https://placehold.co/600x380?text=Delivery+Selfie"
  });

  // 5 Tool categories
  const categories = await Promise.all(
    [
      { name: "Power Tools", description: "Electric and cordless power tools" },
      { name: "Hand Tools", description: "Manual tools for everyday tasks" },
      { name: "Garden Tools", description: "Lawn and garden equipment" },
      { name: "Construction", description: "Heavy construction equipment" },
      { name: "Automotive", description: "Car repair and maintenance tools" }
    ].map((c) =>
      prisma.toolCategory.upsert({
        where: { name: c.name },
        update: {
          description: c.description
        },
        create: c
      })
    )
  );

  // 4 Tools (approved) - 2 for owner1, 2 for owner2
  const now = new Date();

  const tool1 = await ensureTool({
    ownerId: owner1.id,
    categoryId: categories[0].id,
    name: "Cordless Drill Set",
    description: "18V cordless drill with battery and charger",
    priceHourly: 50,
    priceDaily: 300,
    securityDeposit: 1000,
    addressText: "123 Main St, Pune",
    city: "Pune",
    pincode: "411001",
    latitude: 18.5204,
    longitude: 73.8567,
    approvalStatus: "APPROVED"
  });

  const tool2 = await ensureTool({
    ownerId: owner1.id,
    categoryId: categories[1].id,
    name: "Hammer and Chisel Set",
    description: "Professional hammer and chisel set",
    priceHourly: 20,
    priceDaily: 100,
    securityDeposit: 500,
    addressText: "123 Main St, Pune",
    city: "Pune",
    pincode: "411001",
    latitude: 18.5204,
    longitude: 73.8567,
    approvalStatus: "APPROVED"
  });

  const tool3 = await ensureTool({
    ownerId: owner2.id,
    categoryId: categories[2].id,
    name: "Lawn Mower",
    description: "Electric lawn mower for small gardens",
    priceHourly: 100,
    priceDaily: 500,
    securityDeposit: 2000,
    addressText: "456 Park Ave, Pune",
    city: "Pune",
    pincode: "411002",
    latitude: 18.5304,
    longitude: 73.8667,
    approvalStatus: "APPROVED"
  });

  const tool4 = await ensureTool({
    ownerId: owner2.id,
    categoryId: categories[3].id,
    name: "Angle Grinder",
    description: "Heavy-duty angle grinder",
    priceHourly: 80,
    priceDaily: 400,
    securityDeposit: 1500,
    addressText: "456 Park Ave, Pune",
    city: "Pune",
    pincode: "411002",
    latitude: 18.5304,
    longitude: 73.8667,
    approvalStatus: "APPROVED"
  });

  const tools = [tool1, tool2, tool3, tool4];

  // Primary images for tools
  for (let i = 0; i < tools.length; i++) {
    await ensurePrimaryImage(tools[i].id, `https://placehold.co/400x300?text=Tool${i + 1}`);
  }

  // Delivery-ready orders across available, assigned, active, and completed states
  const start1 = new Date(now);
  start1.setDate(start1.getDate() - 2);
  const end1 = new Date(start1);
  end1.setDate(end1.getDate() + 3);

  const orderActive = await ensureOrder(
    {
      renterId: renter1.id,
      ownerId: owner1.id,
      toolId: tools[0].id,
      status: "ACTIVE"
    },
    {
      renterId: renter1.id,
      ownerId: owner1.id,
      toolId: tools[0].id,
      startDatetime: start1,
      endDatetime: end1,
      deliveryAddress: "789 Rent St, Pune",
      deliveryLat: 18.5354,
      deliveryLng: 73.8617,
      toolPrice: 900,
      deliveryCharge: 50,
      platformFeeRenter: 135,
      platformFeeOwner: 135,
      securityDeposit: 1000,
      totalAmount: 2085,
      status: "ACTIVE"
    }
  );

  const assignedStart = new Date(now);
  assignedStart.setDate(assignedStart.getDate() + 1);
  const assignedEnd = new Date(assignedStart);
  assignedEnd.setDate(assignedEnd.getDate() + 2);

  const orderAssigned = await ensureOrder(
    {
      renterId: renter3.id,
      ownerId: owner1.id,
      toolId: tools[1].id,
      status: "CONFIRMED"
    },
    {
      renterId: renter3.id,
      ownerId: owner1.id,
      toolId: tools[1].id,
      startDatetime: assignedStart,
      endDatetime: assignedEnd,
      deliveryAddress: "91 Assigned Lane, Pune",
      deliveryLat: 18.541,
      deliveryLng: 73.871,
      toolPrice: 220,
      deliveryCharge: 50,
      platformFeeRenter: 33,
      platformFeeOwner: 33,
      securityDeposit: 500,
      totalAmount: 803,
      status: "CONFIRMED"
    }
  );

  const availableStart = new Date(now);
  availableStart.setDate(availableStart.getDate() + 3);
  const availableEnd = new Date(availableStart);
  availableEnd.setDate(availableEnd.getDate() + 1);

  const orderAvailable = await ensureOrder(
    {
      renterId: renter2.id,
      ownerId: owner2.id,
      toolId: tools[3].id,
      status: "CONFIRMED"
    },
    {
      renterId: renter2.id,
      ownerId: owner2.id,
      toolId: tools[3].id,
      startDatetime: availableStart,
      endDatetime: availableEnd,
      deliveryAddress: "11 Nearby Jobs Road, Pune",
      deliveryLat: 18.5288,
      deliveryLng: 73.8742,
      toolPrice: 400,
      deliveryCharge: 50,
      platformFeeRenter: 60,
      platformFeeOwner: 60,
      securityDeposit: 1500,
      totalAmount: 2010,
      status: "CONFIRMED"
    }
  );

  const start2 = new Date(now);
  start2.setDate(start2.getDate() - 10);
  const end2 = new Date(start2);
  end2.setDate(end2.getDate() + 2);

  const orderCompleted = await ensureOrder(
    {
      renterId: renter2.id,
      ownerId: owner2.id,
      toolId: tools[2].id,
      status: "COMPLETED"
    },
    {
      renterId: renter2.id,
      ownerId: owner2.id,
      toolId: tools[2].id,
      startDatetime: start2,
      endDatetime: end2,
      actualReturnDatetime: end2,
      deliveryAddress: "321 Return Ave, Pune",
      deliveryLat: 18.5254,
      deliveryLng: 73.8517,
      toolPrice: 1000,
      deliveryCharge: 50,
      platformFeeRenter: 150,
      platformFeeOwner: 150,
      securityDeposit: 2000,
      totalAmount: 3350,
      status: "COMPLETED"
    }
  );

  // Delivery job awaiting final return pickup
  await prisma.deliveryJob.upsert({
    where: { orderId: orderActive.id },
    update: {
      agentId: deliveryAgent.id,
      pickupAddress: "123 Main St, Pune",
      pickupLat: 18.5204,
      pickupLng: 73.8567,
      dropoffAddress: "789 Rent St, Pune",
      dropoffLat: 18.5354,
      dropoffLng: 73.8617,
      distanceKm: 5,
      charge: 50,
      status: "DELIVERED",
      assignedAt: start1,
      pickedAt: start1,
      deliveredAt: new Date(start1.getTime() + 3600000),
      returnedAt: null,
      handoffOtpCode: null,
      handoffOtpHash: null,
      handoffOtpExpiresAt: null,
      returnOtpCode: "764321",
      returnOtpHash: hashOtp("764321"),
      returnOtpExpiresAt: new Date(end1.getTime())
    },
    create: {
      orderId: orderActive.id,
      agentId: deliveryAgent.id,
      pickupAddress: "123 Main St, Pune",
      pickupLat: 18.5204,
      pickupLng: 73.8567,
      dropoffAddress: "789 Rent St, Pune",
      dropoffLat: 18.5354,
      dropoffLng: 73.8617,
      distanceKm: 5,
      charge: 50,
      status: "DELIVERED",
      assignedAt: start1,
      pickedAt: start1,
      deliveredAt: new Date(start1.getTime() + 3600000),
      returnOtpCode: "764321",
      returnOtpHash: hashOtp("764321"),
      returnOtpExpiresAt: new Date(end1.getTime())
    }
  });

  await prisma.deliveryJob.upsert({
    where: { orderId: orderAssigned.id },
    update: {
      agentId: deliveryAgent.id,
      pickupAddress: "123 Main St, Pune",
      pickupLat: 18.5204,
      pickupLng: 73.8567,
      dropoffAddress: "91 Assigned Lane, Pune",
      dropoffLat: 18.541,
      dropoffLng: 73.871,
      distanceKm: 3.7,
      charge: 50,
      status: "ASSIGNED",
      assignedAt: now,
      handoffOtpCode: "341278",
      handoffOtpHash: hashOtp("341278"),
      handoffOtpExpiresAt: new Date(now.getTime() + 30 * 60 * 1000),
      returnOtpCode: null,
      returnOtpHash: null,
      returnOtpExpiresAt: null,
      pickedAt: null,
      deliveredAt: null,
      returnedAt: null
    },
    create: {
      orderId: orderAssigned.id,
      agentId: deliveryAgent.id,
      pickupAddress: "123 Main St, Pune",
      pickupLat: 18.5204,
      pickupLng: 73.8567,
      dropoffAddress: "91 Assigned Lane, Pune",
      dropoffLat: 18.541,
      dropoffLng: 73.871,
      distanceKm: 3.7,
      charge: 50,
      status: "ASSIGNED",
      assignedAt: now,
      handoffOtpCode: "341278",
      handoffOtpHash: hashOtp("341278"),
      handoffOtpExpiresAt: new Date(now.getTime() + 30 * 60 * 1000)
    }
  });

  await prisma.deliveryJob.upsert({
    where: { orderId: orderAvailable.id },
    update: {
      agentId: null,
      pickupAddress: "456 Park Ave, Pune",
      pickupLat: 18.5304,
      pickupLng: 73.8667,
      dropoffAddress: "11 Nearby Jobs Road, Pune",
      dropoffLat: 18.5288,
      dropoffLng: 73.8742,
      distanceKm: 2.5,
      charge: 50,
      status: "UNASSIGNED",
      assignedAt: null,
      pickedAt: null,
      deliveredAt: null,
      returnedAt: null,
      handoffOtpCode: null,
      handoffOtpHash: null,
      handoffOtpExpiresAt: null,
      returnOtpCode: null,
      returnOtpHash: null,
      returnOtpExpiresAt: null
    },
    create: {
      orderId: orderAvailable.id,
      pickupAddress: "456 Park Ave, Pune",
      pickupLat: 18.5304,
      pickupLng: 73.8667,
      dropoffAddress: "11 Nearby Jobs Road, Pune",
      dropoffLat: 18.5288,
      dropoffLng: 73.8742,
      distanceKm: 2.5,
      charge: 50,
      status: "UNASSIGNED"
    }
  });

  // DeliveryJob for COMPLETED order
  await prisma.deliveryJob.upsert({
    where: { orderId: orderCompleted.id },
    update: {
      agentId: deliveryAgent.id,
      pickupAddress: "456 Park Ave, Pune",
      pickupLat: 18.5304,
      pickupLng: 73.8667,
      dropoffAddress: "321 Return Ave, Pune",
      dropoffLat: 18.5254,
      dropoffLng: 73.8517,
      distanceKm: 4,
      charge: 50,
      status: "RETURNED",
      assignedAt: start2,
      pickedAt: start2,
      deliveredAt: new Date(start2.getTime() + 3600000),
      returnedAt: end2,
      handoffOtpCode: null,
      handoffOtpHash: null,
      handoffOtpExpiresAt: null,
      returnOtpCode: null,
      returnOtpHash: null,
      returnOtpExpiresAt: null
    },
    create: {
      orderId: orderCompleted.id,
      agentId: deliveryAgent.id,
      pickupAddress: "456 Park Ave, Pune",
      pickupLat: 18.5304,
      pickupLng: 73.8667,
      dropoffAddress: "321 Return Ave, Pune",
      dropoffLat: 18.5254,
      dropoffLng: 73.8517,
      distanceKm: 4,
      charge: 50,
      status: "RETURNED",
      assignedAt: start2,
      pickedAt: start2,
      deliveredAt: new Date(start2.getTime() + 3600000),
      returnedAt: end2
    }
  });

  console.log("Seed completed: 1 admin, 2 owners, 3 renters, 1 delivery agent, 5 categories, 4 tools, 4 delivery-ready orders");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
