import { Prisma, PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import { createHash } from "crypto";

import { protectKycDocumentNumber } from "../src/utils/kyc-document";

const prisma = new PrismaClient();

const BCRYPT_COST = 12;
const TEST_PASSWORD = "Test@1234";

function hashOtp(otp: string): string {
  return createHash("sha256").update(otp).digest("hex");
}

function toNullableJsonInput(
  value?: Record<string, unknown> | null
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (value === null) {
    return Prisma.JsonNull;
  }

  return value as Prisma.InputJsonValue;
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

async function ensureToolImage(input: {
  toolId: string;
  url: string;
  isPrimary?: boolean;
  orderIndex?: number;
}) {
  const existing = await prisma.toolImage.findFirst({
    where: {
      toolId: input.toolId,
      url: input.url
    }
  });

  if (existing) {
    return prisma.toolImage.update({
      where: { id: existing.id },
      data: {
        isPrimary: input.isPrimary ?? existing.isPrimary,
        orderIndex: input.orderIndex ?? existing.orderIndex
      }
    });
  }

  return prisma.toolImage.create({
    data: {
      toolId: input.toolId,
      url: input.url,
      isPrimary: input.isPrimary ?? false,
      orderIndex: input.orderIndex ?? 0
    }
  });
}

async function ensureOrder(
  match: {
    renterId: string;
    ownerId: string;
    toolId: string;
    status: "PENDING" | "CONFIRMED" | "ACTIVE" | "COMPLETED" | "CANCELLED" | "DISPUTED";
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
    status: "PENDING" | "CONFIRMED" | "ACTIVE" | "COMPLETED" | "CANCELLED" | "DISPUTED";
    cancellationReason?: string;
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

async function ensureSavedAddress(input: {
  userId: string;
  label: string;
  addressText: string;
  city: string;
  pincode: string;
  latitude: number;
  longitude: number;
  isDefault?: boolean;
  deliveryNotes?: string;
}) {
  const existing = await prisma.savedAddress.findFirst({
    where: {
      userId: input.userId,
      label: input.label
    }
  });

  if (existing) {
    return prisma.savedAddress.update({
      where: { id: existing.id },
      data: input
    });
  }

  return prisma.savedAddress.create({
    data: input
  });
}

async function ensureSubscription(input: {
  userId: string;
  planName: string;
  price: number;
  currency: string;
  startsAt: Date;
  expiresAt: Date;
  status: "ACTIVE" | "EXPIRED" | "CANCELLED";
  autoRenew: boolean;
  razorpaySubscriptionId?: string | null;
  cancelledAt?: Date | null;
}) {
  return prisma.subscription.upsert({
    where: {
      userId: input.userId
    },
    update: input,
    create: input
  });
}

async function ensurePayment(
  match: {
    userId: string;
    type: "ADVANCE" | "DEPOSIT" | "PENALTY" | "REFUND" | "SUBSCRIPTION";
    orderId?: string | null;
  },
  data: {
    userId: string;
    orderId?: string | null;
    type: "ADVANCE" | "DEPOSIT" | "PENALTY" | "REFUND" | "SUBSCRIPTION";
    amount: number;
    currency?: string;
    razorpayOrderId?: string | null;
    razorpayPaymentId?: string | null;
    razorpaySignature?: string | null;
    status: "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED";
    gatewayResponse?: Record<string, unknown> | null;
    refundedAmount?: number;
    refundReason?: string | null;
    initiatedAt?: Date;
    completedAt?: Date | null;
  }
) {
  const paymentData: Prisma.PaymentUncheckedCreateInput = {
    userId: data.userId,
    orderId: data.orderId ?? null,
    type: data.type,
    amount: data.amount,
    currency: data.currency ?? "INR",
    razorpayOrderId: data.razorpayOrderId ?? null,
    razorpayPaymentId: data.razorpayPaymentId ?? null,
    razorpaySignature: data.razorpaySignature ?? null,
    status: data.status,
    ...(data.gatewayResponse !== undefined
      ? { gatewayResponse: toNullableJsonInput(data.gatewayResponse) }
      : {}),
    refundedAmount: data.refundedAmount ?? 0,
    refundReason: data.refundReason ?? null,
    initiatedAt: data.initiatedAt ?? new Date(),
    completedAt: data.completedAt ?? null
  };

  const existing = await prisma.payment.findFirst({
    where: {
      userId: match.userId,
      type: match.type,
      orderId: match.orderId ?? null
    }
  });

  if (existing) {
    return prisma.payment.update({
      where: { id: existing.id },
      data: paymentData
    });
  }

  return prisma.payment.create({
    data: paymentData
  });
}

async function ensureReview(input: {
  orderId: string;
  reviewerId: string;
  revieweeId: string;
  toolId?: string | null;
  rating: number;
  comment?: string | null;
  reviewType: "RENTER_TO_OWNER" | "OWNER_TO_RENTER" | "TOOL_REVIEW";
  createdAt?: Date;
}) {
  return prisma.review.upsert({
    where: {
      orderId_reviewerId_reviewType: {
        orderId: input.orderId,
        reviewerId: input.reviewerId,
        reviewType: input.reviewType
      }
    },
    update: {
      revieweeId: input.revieweeId,
      toolId: input.toolId ?? null,
      rating: input.rating,
      comment: input.comment ?? null,
      createdAt: input.createdAt
    },
    create: {
      orderId: input.orderId,
      reviewerId: input.reviewerId,
      revieweeId: input.revieweeId,
      toolId: input.toolId ?? null,
      rating: input.rating,
      comment: input.comment ?? null,
      reviewType: input.reviewType,
      ...(input.createdAt ? { createdAt: input.createdAt } : {})
    }
  });
}

async function ensureDispute(input: {
  orderId: string;
  filedById: string;
  status: "OPEN" | "UNDER_REVIEW" | "RESOLVED";
  title: string;
  description: string;
  resolution?: string | null;
  resolutionNotes?: string | null;
  resolvedById?: string | null;
  resolvedAt?: Date | null;
}) {
  return prisma.orderDispute.upsert({
    where: {
      orderId: input.orderId
    },
    update: {
      filedById: input.filedById,
      status: input.status,
      title: input.title,
      description: input.description,
      resolution: input.resolution ?? null,
      resolutionNotes: input.resolutionNotes ?? null,
      resolvedById: input.resolvedById ?? null,
      resolvedAt: input.resolvedAt ?? null
    },
    create: {
      orderId: input.orderId,
      filedById: input.filedById,
      status: input.status,
      title: input.title,
      description: input.description,
      resolution: input.resolution ?? null,
      resolutionNotes: input.resolutionNotes ?? null,
      resolvedById: input.resolvedById ?? null,
      resolvedAt: input.resolvedAt ?? null
    }
  });
}

async function ensureNotification(input: {
  userId: string;
  title: string;
  body: string;
  type: "KYC" | "BOOKING" | "PAYMENT" | "DELIVERY" | "CHAT" | "DISPUTE" | "SYSTEM";
  isRead?: boolean;
  metadata?: Record<string, unknown> | null;
  sentVia?: string[];
  readAt?: Date | null;
}) {
  const existing = await prisma.notification.findFirst({
    where: {
      userId: input.userId,
      title: input.title,
      body: input.body
    }
  });

  if (existing) {
    return prisma.notification.update({
      where: { id: existing.id },
      data: {
        type: input.type,
        isRead: input.isRead ?? existing.isRead,
        sentVia: input.sentVia ?? existing.sentVia,
        ...(input.metadata !== undefined
          ? { metadata: toNullableJsonInput(input.metadata) }
          : {}),
        ...(input.readAt !== undefined ? { readAt: input.readAt } : {})
      }
    });
  }

  return prisma.notification.create({
    data: {
      userId: input.userId,
      title: input.title,
      body: input.body,
      type: input.type,
      isRead: input.isRead ?? false,
      ...(input.metadata !== undefined
        ? { metadata: toNullableJsonInput(input.metadata) }
        : {}),
      sentVia: input.sentVia ?? ["IN_APP"],
      readAt: input.readAt ?? null
    }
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

  // 5 Admin users
  const admins = await Promise.all(
    [
      {
        email: "admin@borrowbox.com",
        phone: "+919876543201",
        name: "Admin One"
      },
      {
        email: "admin2@borrowbox.com",
        phone: "+919876543208",
        name: "Admin Two"
      },
      {
        email: "admin3@borrowbox.com",
        phone: "+919876543209",
        name: "Admin Three"
      },
      {
        email: "admin4@borrowbox.com",
        phone: "+919876543210",
        name: "Admin Four"
      },
      {
        email: "admin5@borrowbox.com",
        phone: "+919876543211",
        name: "Admin Five"
      }
    ].map((adminInput) =>
      prisma.user.upsert({
        where: { email: adminInput.email },
        update: {
          phone: adminInput.phone,
          name: adminInput.name,
          isEmailVerified: true,
          isPhoneVerified: true
        },
        create: {
          email: adminInput.email,
          phone: adminInput.phone,
          passwordHash,
          name: adminInput.name,
          isEmailVerified: true,
          isPhoneVerified: true
        }
      })
    )
  );

  for (const admin of admins) {
    await ensureRole(admin.id, "ADMIN");
  }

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

  const owner3 = await prisma.user.upsert({
    where: { email: "owner3@borrowbox.com" },
    update: {},
    create: {
      email: "owner3@borrowbox.com",
      phone: "+919876543212",
      passwordHash,
      name: "Owner Three",
      isEmailVerified: true,
      isPhoneVerified: true
    }
  });
  await ensureRole(owner3.id, "OWNER");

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

  const renter4 = await prisma.user.upsert({
    where: { email: "renter4@borrowbox.com" },
    update: {},
    create: {
      email: "renter4@borrowbox.com",
      phone: "+919876543213",
      passwordHash,
      name: "Renter Four",
      isEmailVerified: true,
      isPhoneVerified: true
    }
  });
  await ensureRole(renter4.id, "RENTER");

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
    userId: owner1.id,
    docType: "PAN",
    frontUrl: "https://placehold.co/600x380?text=Owner1+KYC+Front",
    selfieUrl: "https://placehold.co/600x380?text=Owner1+Selfie"
  });

  await ensureApprovedKyc({
    userId: owner2.id,
    docType: "AADHAAR",
    frontUrl: "https://placehold.co/600x380?text=Owner2+KYC+Front",
    backUrl: "https://placehold.co/600x380?text=Owner2+KYC+Back",
    selfieUrl: "https://placehold.co/600x380?text=Owner2+Selfie"
  });

  await ensureApprovedKyc({
    userId: owner3.id,
    docType: "DRIVING_LICENSE",
    frontUrl: "https://placehold.co/600x380?text=Owner3+License+Front",
    backUrl: "https://placehold.co/600x380?text=Owner3+License+Back",
    selfieUrl: "https://placehold.co/600x380?text=Owner3+Selfie"
  });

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
    userId: renter3.id,
    docType: "AADHAAR",
    frontUrl: "https://placehold.co/600x380?text=Renter3+KYC+Front",
    backUrl: "https://placehold.co/600x380?text=Renter3+KYC+Back",
    selfieUrl: "https://placehold.co/600x380?text=Renter3+Selfie"
  });

  await ensureApprovedKyc({
    userId: renter4.id,
    docType: "PASSPORT",
    frontUrl: "https://placehold.co/600x380?text=Renter4+Passport+Front",
    selfieUrl: "https://placehold.co/600x380?text=Renter4+Selfie"
  });

  await ensureApprovedKyc({
    userId: deliveryAgent.id,
    docType: "DRIVING_LICENSE",
    frontUrl: "https://placehold.co/600x380?text=Delivery+License+Front",
    backUrl: "https://placehold.co/600x380?text=Delivery+License+Back",
    selfieUrl: "https://placehold.co/600x380?text=Delivery+Selfie"
  });

  await ensureSavedAddress({
    userId: renter1.id,
    label: "Home",
    addressText: "12 Green Park Society, Baner",
    city: "Pune",
    pincode: "411045",
    latitude: 18.559,
    longitude: 73.7868,
    isDefault: true,
    deliveryNotes: "Ring the main gate bell"
  });

  await ensureSavedAddress({
    userId: renter1.id,
    label: "Site Office",
    addressText: "B-24 Metro Business Hub, Wakad",
    city: "Pune",
    pincode: "411057",
    latitude: 18.5975,
    longitude: 73.7898,
    deliveryNotes: "Deliver near loading bay 2"
  });

  await ensureSavedAddress({
    userId: renter2.id,
    label: "Workshop",
    addressText: "88 Industrial Estate Road, Pimpri",
    city: "Pune",
    pincode: "411018",
    latitude: 18.6298,
    longitude: 73.7997,
    isDefault: true,
    deliveryNotes: "Call before reaching the shutter"
  });

  await ensureSavedAddress({
    userId: renter3.id,
    label: "Apartment",
    addressText: "Tower 6, Riverfront Residency, Kharadi",
    city: "Pune",
    pincode: "411014",
    latitude: 18.5512,
    longitude: 73.947,
    isDefault: true,
    deliveryNotes: "Security will guide you to Tower 6"
  });

  await ensureSavedAddress({
    userId: renter4.id,
    label: "Studio",
    addressText: "14 Design Lane, Indiranagar",
    city: "Bengaluru",
    pincode: "560038",
    latitude: 12.9784,
    longitude: 77.6408,
    isDefault: true,
    deliveryNotes: "Use the side entrance after 10 AM"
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

  // Approved tools across multiple categories and cities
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

  const tool5 = await ensureTool({
    ownerId: owner1.id,
    categoryId: categories[4].id,
    name: "Hydraulic Car Jack Kit",
    description: "2 ton hydraulic jack with stands and lug wrench set",
    priceHourly: 45,
    priceDaily: 260,
    securityDeposit: 900,
    addressText: "45 Service Road, Aundh",
    city: "Pune",
    pincode: "411007",
    latitude: 18.5607,
    longitude: 73.8077,
    approvalStatus: "APPROVED"
  });

  const tool6 = await ensureTool({
    ownerId: owner1.id,
    categoryId: categories[3].id,
    name: "Tile Cutter Pro",
    description: "Manual tile cutter suitable for flooring and backsplash jobs",
    priceHourly: 35,
    priceDaily: 220,
    securityDeposit: 800,
    addressText: "72 Contractor Hub, Hadapsar",
    city: "Pune",
    pincode: "411028",
    latitude: 18.5089,
    longitude: 73.926,
    approvalStatus: "APPROVED"
  });

  const tool7 = await ensureTool({
    ownerId: owner2.id,
    categoryId: categories[0].id,
    name: "Rotary Hammer Pro",
    description: "SDS rotary hammer drill for masonry and concrete work",
    priceHourly: 90,
    priceDaily: 480,
    securityDeposit: 1800,
    addressText: "18 Builder Street, Dadar",
    city: "Mumbai",
    pincode: "400014",
    latitude: 19.0178,
    longitude: 72.8478,
    approvalStatus: "APPROVED"
  });

  const tool8 = await ensureTool({
    ownerId: owner2.id,
    categoryId: categories[2].id,
    name: "Hedge Trimmer",
    description: "Electric hedge trimmer with guard and extension cable",
    priceHourly: 60,
    priceDaily: 280,
    securityDeposit: 1200,
    addressText: "90 Garden Lane, Kothrud",
    city: "Pune",
    pincode: "411038",
    latitude: 18.5074,
    longitude: 73.8077,
    approvalStatus: "APPROVED"
  });

  const tool9 = await ensureTool({
    ownerId: owner3.id,
    categoryId: categories[3].id,
    name: "Concrete Mixer 120L",
    description: "Portable concrete mixer for small site pours and renovation work",
    priceHourly: 180,
    priceDaily: 900,
    securityDeposit: 3500,
    addressText: "11 Site Yard Road, Whitefield",
    city: "Bengaluru",
    pincode: "560066",
    latitude: 12.9698,
    longitude: 77.7499,
    approvalStatus: "APPROVED"
  });

  const tool10 = await ensureTool({
    ownerId: owner3.id,
    categoryId: categories[4].id,
    name: "Impact Wrench Set",
    description: "Impact wrench with sockets for wheel and suspension jobs",
    priceHourly: 85,
    priceDaily: 420,
    securityDeposit: 1600,
    addressText: "22 Auto Market Road, Begumpet",
    city: "Hyderabad",
    pincode: "500016",
    latitude: 17.4448,
    longitude: 78.4669,
    approvalStatus: "APPROVED"
  });

  const tools = [tool1, tool2, tool3, tool4, tool5, tool6, tool7, tool8, tool9, tool10];

  const toolImageSets = [
    [
      "https://placehold.co/600x400?text=Cordless+Drill+Primary",
      "https://placehold.co/600x400?text=Cordless+Drill+Accessories"
    ],
    [
      "https://placehold.co/600x400?text=Hammer+Set+Primary",
      "https://placehold.co/600x400?text=Hammer+Set+Case"
    ],
    [
      "https://placehold.co/600x400?text=Lawn+Mower+Primary",
      "https://placehold.co/600x400?text=Lawn+Mower+Handle"
    ],
    [
      "https://placehold.co/600x400?text=Angle+Grinder+Primary",
      "https://placehold.co/600x400?text=Angle+Grinder+Disc"
    ],
    [
      "https://placehold.co/600x400?text=Car+Jack+Primary",
      "https://placehold.co/600x400?text=Car+Jack+Stands"
    ],
    [
      "https://placehold.co/600x400?text=Tile+Cutter+Primary",
      "https://placehold.co/600x400?text=Tile+Cutter+Guide"
    ],
    [
      "https://placehold.co/600x400?text=Rotary+Hammer+Primary",
      "https://placehold.co/600x400?text=Rotary+Hammer+Bits"
    ],
    [
      "https://placehold.co/600x400?text=Hedge+Trimmer+Primary",
      "https://placehold.co/600x400?text=Hedge+Trimmer+Blade"
    ],
    [
      "https://placehold.co/600x400?text=Concrete+Mixer+Primary",
      "https://placehold.co/600x400?text=Concrete+Mixer+Drum"
    ],
    [
      "https://placehold.co/600x400?text=Impact+Wrench+Primary",
      "https://placehold.co/600x400?text=Impact+Wrench+Sockets"
    ]
  ];

  for (let i = 0; i < tools.length; i += 1) {
    await ensurePrimaryImage(tools[i].id, toolImageSets[i][0]);
    await ensureToolImage({
      toolId: tools[i].id,
      url: toolImageSets[i][1],
      isPrimary: false,
      orderIndex: 1
    });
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

  const pendingStart = new Date(now);
  pendingStart.setDate(pendingStart.getDate() + 5);
  const pendingEnd = new Date(pendingStart);
  pendingEnd.setDate(pendingEnd.getDate() + 2);

  const orderPending = await ensureOrder(
    {
      renterId: renter4.id,
      ownerId: owner2.id,
      toolId: tools[7].id,
      status: "PENDING"
    },
    {
      renterId: renter4.id,
      ownerId: owner2.id,
      toolId: tools[7].id,
      startDatetime: pendingStart,
      endDatetime: pendingEnd,
      deliveryAddress: "14 Design Lane, Indiranagar, Bengaluru, 560038",
      deliveryLat: 12.9784,
      deliveryLng: 77.6408,
      toolPrice: 560,
      deliveryCharge: 80,
      platformFeeRenter: 84,
      platformFeeOwner: 84,
      securityDeposit: 1200,
      totalAmount: 1924,
      status: "PENDING"
    }
  );

  const cancelledStart = new Date(now);
  cancelledStart.setDate(cancelledStart.getDate() - 4);
  const cancelledEnd = new Date(cancelledStart);
  cancelledEnd.setDate(cancelledEnd.getDate() + 1);

  const orderCancelled = await ensureOrder(
    {
      renterId: renter3.id,
      ownerId: owner3.id,
      toolId: tools[8].id,
      status: "CANCELLED"
    },
    {
      renterId: renter3.id,
      ownerId: owner3.id,
      toolId: tools[8].id,
      startDatetime: cancelledStart,
      endDatetime: cancelledEnd,
      deliveryAddress: "Tower 6, Riverfront Residency, Kharadi, Pune, 411014",
      deliveryLat: 18.5512,
      deliveryLng: 73.947,
      toolPrice: 900,
      deliveryCharge: 100,
      platformFeeRenter: 135,
      platformFeeOwner: 135,
      securityDeposit: 3500,
      totalAmount: 4770,
      status: "CANCELLED",
      cancellationReason: "Project schedule changed before dispatch."
    }
  );

  const disputedStart = new Date(now);
  disputedStart.setDate(disputedStart.getDate() - 12);
  const disputedEnd = new Date(disputedStart);
  disputedEnd.setDate(disputedEnd.getDate() + 2);

  const orderDisputed = await ensureOrder(
    {
      renterId: renter1.id,
      ownerId: owner2.id,
      toolId: tools[6].id,
      status: "DISPUTED"
    },
    {
      renterId: renter1.id,
      ownerId: owner2.id,
      toolId: tools[6].id,
      startDatetime: disputedStart,
      endDatetime: disputedEnd,
      actualReturnDatetime: new Date(disputedEnd.getTime() + 2 * 60 * 60 * 1000),
      deliveryAddress: "12 Green Park Society, Baner, Pune, 411045",
      deliveryLat: 18.559,
      deliveryLng: 73.7868,
      toolPrice: 960,
      deliveryCharge: 120,
      platformFeeRenter: 144,
      platformFeeOwner: 144,
      securityDeposit: 1800,
      totalAmount: 3224,
      status: "DISPUTED"
    }
  );

  const completedStart2 = new Date(now);
  completedStart2.setDate(completedStart2.getDate() - 18);
  const completedEnd2 = new Date(completedStart2);
  completedEnd2.setDate(completedEnd2.getDate() + 3);

  const orderCompleted2 = await ensureOrder(
    {
      renterId: renter3.id,
      ownerId: owner1.id,
      toolId: tools[4].id,
      status: "COMPLETED"
    },
    {
      renterId: renter3.id,
      ownerId: owner1.id,
      toolId: tools[4].id,
      startDatetime: completedStart2,
      endDatetime: completedEnd2,
      actualReturnDatetime: completedEnd2,
      deliveryAddress: "88 Industrial Estate Road, Pimpri, Pune, 411018",
      deliveryLat: 18.6298,
      deliveryLng: 73.7997,
      toolPrice: 780,
      deliveryCharge: 60,
      platformFeeRenter: 117,
      platformFeeOwner: 117,
      securityDeposit: 900,
      totalAmount: 1857,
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

  await prisma.deliveryJob.upsert({
    where: { orderId: orderDisputed.id },
    update: {
      agentId: deliveryAgent.id,
      pickupAddress: "18 Builder Street, Dadar, Mumbai",
      pickupLat: 19.0178,
      pickupLng: 72.8478,
      dropoffAddress: "12 Green Park Society, Baner, Pune, 411045",
      dropoffLat: 18.559,
      dropoffLng: 73.7868,
      distanceKm: 150,
      charge: 120,
      status: "RETURNED",
      assignedAt: disputedStart,
      pickedAt: disputedStart,
      deliveredAt: new Date(disputedStart.getTime() + 4 * 60 * 60 * 1000),
      returnedAt: new Date(disputedEnd.getTime() + 2 * 60 * 60 * 1000),
      handoffOtpCode: null,
      handoffOtpHash: null,
      handoffOtpExpiresAt: null,
      returnOtpCode: null,
      returnOtpHash: null,
      returnOtpExpiresAt: null
    },
    create: {
      orderId: orderDisputed.id,
      agentId: deliveryAgent.id,
      pickupAddress: "18 Builder Street, Dadar, Mumbai",
      pickupLat: 19.0178,
      pickupLng: 72.8478,
      dropoffAddress: "12 Green Park Society, Baner, Pune, 411045",
      dropoffLat: 18.559,
      dropoffLng: 73.7868,
      distanceKm: 150,
      charge: 120,
      status: "RETURNED",
      assignedAt: disputedStart,
      pickedAt: disputedStart,
      deliveredAt: new Date(disputedStart.getTime() + 4 * 60 * 60 * 1000),
      returnedAt: new Date(disputedEnd.getTime() + 2 * 60 * 60 * 1000)
    }
  });

  await prisma.deliveryJob.upsert({
    where: { orderId: orderCompleted2.id },
    update: {
      agentId: deliveryAgent.id,
      pickupAddress: "45 Service Road, Aundh, Pune",
      pickupLat: 18.5607,
      pickupLng: 73.8077,
      dropoffAddress: "88 Industrial Estate Road, Pimpri, Pune, 411018",
      dropoffLat: 18.6298,
      dropoffLng: 73.7997,
      distanceKm: 13.5,
      charge: 60,
      status: "RETURNED",
      assignedAt: completedStart2,
      pickedAt: completedStart2,
      deliveredAt: new Date(completedStart2.getTime() + 90 * 60 * 1000),
      returnedAt: completedEnd2,
      handoffOtpCode: null,
      handoffOtpHash: null,
      handoffOtpExpiresAt: null,
      returnOtpCode: null,
      returnOtpHash: null,
      returnOtpExpiresAt: null
    },
    create: {
      orderId: orderCompleted2.id,
      agentId: deliveryAgent.id,
      pickupAddress: "45 Service Road, Aundh, Pune",
      pickupLat: 18.5607,
      pickupLng: 73.8077,
      dropoffAddress: "88 Industrial Estate Road, Pimpri, Pune, 411018",
      dropoffLat: 18.6298,
      dropoffLng: 73.7997,
      distanceKm: 13.5,
      charge: 60,
      status: "RETURNED",
      assignedAt: completedStart2,
      pickedAt: completedStart2,
      deliveredAt: new Date(completedStart2.getTime() + 90 * 60 * 1000),
      returnedAt: completedEnd2
    }
  });

  const subscriptionStartsAt = new Date(now);
  subscriptionStartsAt.setDate(subscriptionStartsAt.getDate() - 15);
  const subscriptionExpiresAt = new Date(subscriptionStartsAt);
  subscriptionExpiresAt.setFullYear(subscriptionExpiresAt.getFullYear() + 1);

  await ensureSubscription({
    userId: renter1.id,
    planName: "BorrowBox Plus",
    price: 5000,
    currency: "INR",
    startsAt: subscriptionStartsAt,
    expiresAt: subscriptionExpiresAt,
    status: "ACTIVE",
    autoRenew: false,
    razorpaySubscriptionId: null,
    cancelledAt: null
  });

  await Promise.all([
    ensurePayment(
      { userId: renter1.id, type: "ADVANCE", orderId: orderActive.id },
      {
        userId: renter1.id,
        orderId: orderActive.id,
        type: "ADVANCE",
        amount: 2085,
        currency: "INR",
        razorpayOrderId: "order_demo_active_advance",
        razorpayPaymentId: "pay_demo_active_advance",
        razorpaySignature: "signature_demo_active_advance",
        status: "SUCCESS",
        gatewayResponse: { seed: true, orderStatus: "ACTIVE" },
        refundedAmount: 0,
        initiatedAt: start1,
        completedAt: start1
      }
    ),
    ensurePayment(
      { userId: renter3.id, type: "ADVANCE", orderId: orderAssigned.id },
      {
        userId: renter3.id,
        orderId: orderAssigned.id,
        type: "ADVANCE",
        amount: 803,
        currency: "INR",
        razorpayOrderId: "order_demo_assigned_advance",
        status: "PENDING",
        gatewayResponse: { seed: true, orderStatus: "CONFIRMED" },
        refundedAmount: 0,
        initiatedAt: now,
        completedAt: null
      }
    ),
    ensurePayment(
      { userId: renter2.id, type: "ADVANCE", orderId: orderAvailable.id },
      {
        userId: renter2.id,
        orderId: orderAvailable.id,
        type: "ADVANCE",
        amount: 2010,
        currency: "INR",
        razorpayOrderId: "order_demo_available_advance",
        razorpayPaymentId: "pay_demo_available_advance",
        razorpaySignature: "signature_demo_available_advance",
        status: "SUCCESS",
        gatewayResponse: { seed: true, orderStatus: "CONFIRMED" },
        refundedAmount: 0,
        initiatedAt: now,
        completedAt: now
      }
    ),
    ensurePayment(
      { userId: renter2.id, type: "ADVANCE", orderId: orderCompleted.id },
      {
        userId: renter2.id,
        orderId: orderCompleted.id,
        type: "ADVANCE",
        amount: 3350,
        currency: "INR",
        razorpayOrderId: "order_demo_completed_advance",
        razorpayPaymentId: "pay_demo_completed_advance",
        razorpaySignature: "signature_demo_completed_advance",
        status: "SUCCESS",
        gatewayResponse: { seed: true, orderStatus: "COMPLETED" },
        refundedAmount: 0,
        initiatedAt: start2,
        completedAt: start2
      }
    ),
    ensurePayment(
      { userId: renter2.id, type: "REFUND", orderId: orderCompleted.id },
      {
        userId: renter2.id,
        orderId: orderCompleted.id,
        type: "REFUND",
        amount: 2000,
        currency: "INR",
        status: "SUCCESS",
        gatewayResponse: { seed: true, reason: "Deposit released after return" },
        refundedAmount: 0,
        refundReason: "Security deposit returned after successful inspection",
        initiatedAt: end2,
        completedAt: end2
      }
    ),
    ensurePayment(
      { userId: renter3.id, type: "REFUND", orderId: orderCancelled.id },
      {
        userId: renter3.id,
        orderId: orderCancelled.id,
        type: "REFUND",
        amount: 4770,
        currency: "INR",
        status: "SUCCESS",
        gatewayResponse: { seed: true, reason: "Cancelled before dispatch" },
        refundedAmount: 0,
        refundReason: "Full refund issued after cancellation",
        initiatedAt: cancelledEnd,
        completedAt: cancelledEnd
      }
    ),
    ensurePayment(
      { userId: renter1.id, type: "SUBSCRIPTION", orderId: null },
      {
        userId: renter1.id,
        orderId: null,
        type: "SUBSCRIPTION",
        amount: 5000,
        currency: "INR",
        razorpayOrderId: "order_demo_subscription_renter1",
        razorpayPaymentId: "pay_demo_subscription_renter1",
        razorpaySignature: "signature_demo_subscription_renter1",
        status: "SUCCESS",
        gatewayResponse: { seed: true, planName: "BorrowBox Plus" },
        refundedAmount: 0,
        initiatedAt: subscriptionStartsAt,
        completedAt: subscriptionStartsAt
      }
    )
  ]);

  await Promise.all([
    ensureReview({
      orderId: orderCompleted.id,
      reviewerId: renter2.id,
      revieweeId: owner2.id,
      rating: 4,
      comment: "Smooth pickup and the lawn mower worked exactly as described.",
      reviewType: "RENTER_TO_OWNER",
      createdAt: end2
    }),
    ensureReview({
      orderId: orderCompleted.id,
      reviewerId: renter2.id,
      revieweeId: owner2.id,
      toolId: tools[2].id,
      rating: 5,
      comment: "Well maintained and easy to use for a weekend garden job.",
      reviewType: "TOOL_REVIEW",
      createdAt: end2
    }),
    ensureReview({
      orderId: orderCompleted.id,
      reviewerId: owner2.id,
      revieweeId: renter2.id,
      rating: 5,
      comment: "Returned on time and kept the tool clean.",
      reviewType: "OWNER_TO_RENTER",
      createdAt: end2
    }),
    ensureReview({
      orderId: orderCompleted2.id,
      reviewerId: renter3.id,
      revieweeId: owner1.id,
      rating: 5,
      comment: "Great communication and the jack kit was ready before pickup.",
      reviewType: "RENTER_TO_OWNER",
      createdAt: completedEnd2
    }),
    ensureReview({
      orderId: orderCompleted2.id,
      reviewerId: renter3.id,
      revieweeId: owner1.id,
      toolId: tools[4].id,
      rating: 4,
      comment: "Everything needed for a basic repair was included.",
      reviewType: "TOOL_REVIEW",
      createdAt: completedEnd2
    }),
    ensureReview({
      orderId: orderCompleted2.id,
      reviewerId: owner1.id,
      revieweeId: renter3.id,
      rating: 5,
      comment: "Handled the return well and stayed responsive throughout the rental.",
      reviewType: "OWNER_TO_RENTER",
      createdAt: completedEnd2
    })
  ]);

  await Promise.all([
    ensureDispute({
      orderId: orderDisputed.id,
      filedById: renter1.id,
      status: "UNDER_REVIEW",
      title: "Damage charge disputed",
      description: "Renter says the rotary hammer already had a cracked side handle before use.",
      resolution: null,
      resolutionNotes: null,
      resolvedById: null,
      resolvedAt: null
    }),
    ensureDispute({
      orderId: orderCompleted2.id,
      filedById: owner1.id,
      status: "RESOLVED",
      title: "Late return follow-up",
      description: "Owner raised a delay concern after pickup scheduling shifted by a few hours.",
      resolution: "RENTER",
      resolutionNotes: "Admin reviewed the chat and waived the penalty because the delay was coordinated.",
      resolvedById: admins[0].id,
      resolvedAt: new Date(completedEnd2.getTime() + 24 * 60 * 60 * 1000)
    })
  ]);

  await Promise.all([
    ensureNotification({
      userId: admins[0].id,
      title: "Demo dispute queue",
      body: "A seeded dispute is ready for review in the admin console.",
      type: "DISPUTE",
      metadata: { orderId: orderDisputed.id },
      sentVia: ["IN_APP"]
    }),
    ensureNotification({
      userId: admins[1].id,
      title: "Demo subscription insight",
      body: "BorrowBox Plus now has an active demo subscriber to review.",
      type: "SYSTEM",
      metadata: { userId: renter1.id },
      sentVia: ["IN_APP"]
    }),
    ensureNotification({
      userId: admins[2].id,
      title: "Demo delivery assignment",
      body: "There is an unassigned delivery-ready order waiting in the admin delivery panel.",
      type: "DELIVERY",
      metadata: { orderId: orderAvailable.id },
      sentVia: ["IN_APP"]
    }),
    ensureNotification({
      userId: admins[3].id,
      title: "Demo refund activity",
      body: "Recent seeded refunds are available in the payments dashboard.",
      type: "PAYMENT",
      metadata: { orderId: orderCancelled.id },
      sentVia: ["IN_APP"]
    }),
    ensureNotification({
      userId: admins[4].id,
      title: "Demo moderation inbox",
      body: "Your seed data includes approved KYC, listings, and workflow records for review.",
      type: "SYSTEM",
      sentVia: ["IN_APP"]
    }),
    ensureNotification({
      userId: renter1.id,
      title: "BorrowBox Plus active",
      body: "Your demo subscription is active and fee waivers apply on eligible bookings.",
      type: "PAYMENT",
      metadata: { subscription: true },
      sentVia: ["IN_APP"]
    }),
    ensureNotification({
      userId: owner1.id,
      title: "Completed rental review received",
      body: "A seeded renter review is available on your completed jack kit order.",
      type: "BOOKING",
      metadata: { orderId: orderCompleted2.id },
      sentVia: ["IN_APP"]
    }),
    ensureNotification({
      userId: deliveryAgent.id,
      title: "Assigned delivery demo",
      body: "You have active, assigned, completed, and available delivery jobs in the seeded workspace.",
      type: "DELIVERY",
      metadata: { orderId: orderAssigned.id },
      sentVia: ["IN_APP"]
    })
  ]);

  console.log(
    "Seed completed: 5 admins, 3 owners, 4 renters, 1 delivery agent, 5 categories, 10 tools, 8 orders, saved addresses, subscription, payments, reviews, disputes, and notifications"
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
