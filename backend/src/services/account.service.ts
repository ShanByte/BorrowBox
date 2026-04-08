import { NotificationType, Prisma } from "@prisma/client";
import { z } from "zod";

import { createAdminNotifications } from "../utils/notifications";
import { prisma } from "../utils/prisma";
import { ServiceError } from "../utils/service-error";

type Actor = {
  id: string;
  roles: string[];
};

const updateAccountProfileSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email(),
  phone: z.string().trim().min(10).max(15),
  avatarUrl: z.union([z.string().trim().url().max(500), z.literal(""), z.null()]).optional()
});

const ownerBankDetailSchema = z.object({
  accountHolderName: z.string().trim().min(2).max(120),
  bankName: z.string().trim().min(2).max(120),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{9,18}$/, "Account number must be 9 to 18 digits."),
  ifscCode: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter a valid IFSC code.")),
  branchName: z.string().trim().min(2).max(120).optional().or(z.literal("")),
  upiId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/, "Enter a valid UPI ID.")
    .optional()
    .or(z.literal(""))
});

function ensureOwner(actor: Actor) {
  if (!actor.roles.includes("OWNER")) {
    throw new ServiceError(403, "Only owner accounts can manage payout details.");
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizePhone(phone: string): string {
  const trimmed = phone.trim();
  const digitsOnly = trimmed.replace(/\D/g, "");

  if (trimmed.startsWith("+")) {
    return `+${digitsOnly}`;
  }

  if (digitsOnly.startsWith("00")) {
    return `+${digitsOnly.slice(2)}`;
  }

  if (digitsOnly.length === 10) {
    return `+91${digitsOnly}`;
  }

  if (digitsOnly.length === 12 && digitsOnly.startsWith("91")) {
    return `+${digitsOnly}`;
  }

  if (digitsOnly.length >= 11 && digitsOnly.length <= 15) {
    return `+${digitsOnly}`;
  }

  return trimmed;
}

function maskAccountNumber(value: string): string {
  const clean = value.trim();
  if (clean.length <= 4) {
    return clean;
  }

  return `${"*".repeat(Math.max(clean.length - 4, 0))}${clean.slice(-4)}`;
}

function serializeProfile(user: {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl: string | null;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
  roles: Array<{ role: string }>;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    roles: user.roles.map((role) => role.role)
  };
}

function serializeOwnerBankDetail(detail: {
  id: string;
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branchName: string | null;
  upiId: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: detail.id,
    accountHolderName: detail.accountHolderName,
    bankName: detail.bankName,
    accountNumber: detail.accountNumber,
    accountNumberMasked: maskAccountNumber(detail.accountNumber),
    ifscCode: detail.ifscCode,
    branchName: detail.branchName,
    upiId: detail.upiId,
    createdAt: detail.createdAt.toISOString(),
    updatedAt: detail.updatedAt.toISOString()
  };
}

export async function getMyProfile(actor: Actor) {
  const user = await prisma.user.findFirst({
    where: {
      id: actor.id,
      deletedAt: null
    },
    include: {
      roles: {
        where: {
          isActive: true
        },
        orderBy: {
          grantedAt: "asc"
        }
      }
    }
  });

  if (!user) {
    throw new ServiceError(404, "Profile not found.");
  }

  return serializeProfile(user);
}

export async function updateMyProfile(
  actor: Actor,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  const input = updateAccountProfileSchema.parse(payload);
  const email = normalizeEmail(input.email);
  const phone = normalizePhone(input.phone);
  const avatarUrl =
    typeof input.avatarUrl === "string" && input.avatarUrl.trim().length > 0
      ? input.avatarUrl.trim()
      : null;

  const user = await prisma.user.findFirst({
    where: {
      id: actor.id,
      deletedAt: null
    },
    include: {
      roles: {
        where: {
          isActive: true
        },
        orderBy: {
          grantedAt: "asc"
        }
      }
    }
  });

  if (!user) {
    throw new ServiceError(404, "Profile not found.");
  }

  const conflictingUser = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      id: {
        not: actor.id
      },
      OR: [
        {
          email: {
            equals: email,
            mode: "insensitive"
          }
        },
        {
          phone
        }
      ]
    },
    select: {
      id: true
    }
  });

  if (conflictingUser) {
    throw new ServiceError(
      409,
      "That email or phone number is already being used by another account."
    );
  }

  const updatedUser = await prisma.$transaction(async (tx) => {
    const nextUser = await tx.user.update({
      where: {
        id: actor.id
      },
      data: {
        name: input.name.trim(),
        email,
        phone,
        avatarUrl,
        isEmailVerified: email === user.email ? user.isEmailVerified : false,
        isPhoneVerified: phone === user.phone ? user.isPhoneVerified : false
      },
      include: {
        roles: {
          where: {
            isActive: true
          },
          orderBy: {
            grantedAt: "asc"
          }
        }
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "ACCOUNT_PROFILE_UPDATED",
        resourceType: "USER",
        resourceId: actor.id,
        oldValue: {
          name: user.name,
          email: user.email,
          phone: user.phone,
          avatarUrl: user.avatarUrl
        },
        newValue: {
          name: nextUser.name,
          email: nextUser.email,
          phone: nextUser.phone,
          avatarUrl: nextUser.avatarUrl
        },
        ipAddress,
        userAgent
      }
    });

    return nextUser;
  });

  return serializeProfile(updatedUser);
}

export async function getMyOwnerBankDetails(actor: Actor) {
  ensureOwner(actor);

  const detail = await prisma.ownerBankDetail.findUnique({
    where: {
      userId: actor.id
    }
  });

  return {
    ready: Boolean(detail),
    details: detail ? serializeOwnerBankDetail(detail) : null
  };
}

export async function upsertMyOwnerBankDetails(
  actor: Actor,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureOwner(actor);

  const input = ownerBankDetailSchema.parse(payload);
  const owner = await prisma.user.findFirst({
    where: {
      id: actor.id,
      deletedAt: null
    },
    select: {
      id: true,
      name: true,
      email: true
    }
  });

  if (!owner) {
    throw new ServiceError(404, "Owner account not found.");
  }

  const branchName = input.branchName?.trim() ? input.branchName.trim() : null;
  const upiId = input.upiId?.trim() ? input.upiId.trim() : null;
  const existing = await prisma.ownerBankDetail.findUnique({
    where: {
      userId: actor.id
    }
  });

  const detail = await prisma.$transaction(async (tx) => {
    const nextDetail = await tx.ownerBankDetail.upsert({
      where: {
        userId: actor.id
      },
      create: {
        userId: actor.id,
        accountHolderName: input.accountHolderName.trim(),
        bankName: input.bankName.trim(),
        accountNumber: input.accountNumber.trim(),
        ifscCode: input.ifscCode,
        branchName,
        upiId
      },
      update: {
        accountHolderName: input.accountHolderName.trim(),
        bankName: input.bankName.trim(),
        accountNumber: input.accountNumber.trim(),
        ifscCode: input.ifscCode,
        branchName,
        upiId
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: existing ? "OWNER_BANK_DETAIL_UPDATED" : "OWNER_BANK_DETAIL_CREATED",
        resourceType: "OWNER_BANK_DETAIL",
        resourceId: nextDetail.id,
        oldValue: existing
          ? {
              accountHolderName: existing.accountHolderName,
              bankName: existing.bankName,
              accountNumberMasked: maskAccountNumber(existing.accountNumber),
              ifscCode: existing.ifscCode,
              branchName: existing.branchName,
              upiId: existing.upiId
            }
          : Prisma.JsonNull,
        newValue: {
          accountHolderName: nextDetail.accountHolderName,
          bankName: nextDetail.bankName,
          accountNumberMasked: maskAccountNumber(nextDetail.accountNumber),
          ifscCode: nextDetail.ifscCode,
          branchName: nextDetail.branchName,
          upiId: nextDetail.upiId
        },
        ipAddress,
        userAgent
      }
    });

    return nextDetail;
  });

  await createAdminNotifications({
    type: NotificationType.PAYMENT,
    title: existing ? "Owner payout details updated" : "Owner payout details added",
    body: `${owner.name} updated the bank details used for owner settlements.`,
    metadata: {
      path: "/admin/owner-payouts",
      ownerId: owner.id,
      ownerEmail: owner.email
    }
  });

  return {
    ready: true,
    details: serializeOwnerBankDetail(detail)
  };
}
