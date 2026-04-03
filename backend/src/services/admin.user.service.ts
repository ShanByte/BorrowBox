import { KycStatus, NotificationType, Prisma, Role } from "@prisma/client";
import { z } from "zod";

import { maskKycDocumentNumber } from "../utils/kyc-document";
import { createUserNotifications } from "../utils/notifications";
import { prisma } from "../utils/prisma";
import { ServiceError } from "../utils/service-error";

type Actor = {
  id: string;
  roles: string[];
};

const usersQuerySchema = z
  .object({
    q: z.string().trim().min(1).optional(),
    role: z.nativeEnum(Role).optional(),
    kycStatus: z.nativeEnum(KycStatus).optional(),
    dateFrom: z.coerce.date().optional(),
    dateTo: z.coerce.date().optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20)
  })
  .superRefine((value, ctx) => {
    if ((value.dateFrom && !value.dateTo) || (!value.dateFrom && value.dateTo)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dateFrom"],
        message: "dateFrom and dateTo must be provided together."
      });
    }

    if (value.dateFrom && value.dateTo && value.dateTo < value.dateFrom) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dateTo"],
        message: "dateTo must be on or after dateFrom."
      });
    }
  });

const userIdSchema = z.string().uuid();
const kycRejectSchema = z.object({
  reason: z.string().trim().min(10).max(500)
});
const kycQueueQuerySchema = z.object({
  q: z.string().trim().min(1).optional(),
  status: z.nativeEnum(KycStatus).default(KycStatus.PENDING),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(12)
});
const ownerPayoutsQuerySchema = z.object({
  q: z.string().trim().min(1).optional(),
  payoutStatus: z.enum(["READY", "MISSING"]).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20)
});

function ensureAdmin(actor: Actor): void {
  if (!actor.roles.includes("ADMIN")) {
    throw new ServiceError(403, "Forbidden");
  }
}

function getKycStatusSummary(
  docs: Array<{ status: KycStatus; createdAt: Date }>
): KycStatus | "NOT_SUBMITTED" {
  if (docs.length === 0) {
    return "NOT_SUBMITTED";
  }

  const [latest] = [...docs].sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());
  return latest.status;
}

function maskAccountNumber(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  const clean = value.trim();
  if (clean.length <= 4) {
    return clean;
  }

  return `${"*".repeat(Math.max(clean.length - 4, 0))}${clean.slice(-4)}`;
}

function toNumber(value: Prisma.Decimal | number | null | undefined): number {
  if (value === null || value === undefined) {
    return 0;
  }

  return Number(value);
}

function buildKycQueueItem(entry: {
  id: string;
  docType: string;
  docNumberEncrypted: string | null;
  frontUrl: string;
  backUrl: string | null;
  selfieUrl: string | null;
  status: KycStatus;
  rejectionReason: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
  reviewedBy: { id: string; name: string; email: string } | null;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string;
    createdAt: Date;
    roles: Array<{ role: Role }>;
  };
}) {
  return {
    id: entry.id,
    docType: entry.docType,
    docNumberMasked: maskKycDocumentNumber(entry.docNumberEncrypted),
    frontUrl: entry.frontUrl,
    backUrl: entry.backUrl,
    selfieUrl: entry.selfieUrl,
    status: entry.status,
    rejectionReason: entry.rejectionReason,
    reviewedAt: entry.reviewedAt?.toISOString() ?? null,
    reviewedBy: entry.reviewedBy
      ? {
          id: entry.reviewedBy.id,
          name: entry.reviewedBy.name,
          email: entry.reviewedBy.email
        }
      : null,
    createdAt: entry.createdAt.toISOString(),
    user: {
      id: entry.user.id,
      name: entry.user.name,
      email: entry.user.email,
      phone: entry.user.phone,
      roles: entry.user.roles.map((role) => role.role),
      registeredAt: entry.user.createdAt.toISOString()
    }
  };
}

export async function getKycQueue(actor: Actor, query: unknown) {
  ensureAdmin(actor);

  const input = kycQueueQuerySchema.parse(query);
  const users = await prisma.user.findMany({
    where: {
      deletedAt: null,
      ...(input.q
        ? {
            OR: [
              { name: { contains: input.q, mode: "insensitive" } },
              { email: { contains: input.q, mode: "insensitive" } },
              { phone: { contains: input.q, mode: "insensitive" } }
            ]
          }
        : {})
    },
    orderBy: {
      createdAt: "desc"
    },
    include: {
      roles: {
        where: { isActive: true },
        orderBy: {
          grantedAt: "asc"
        }
      },
      kycDocuments: {
        take: 1,
        orderBy: {
          createdAt: "desc"
        },
        include: {
          reviewedBy: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        }
      }
    }
  });

  const latestEntries = users
    .map((user) => {
      const latestKyc = user.kycDocuments[0];
      if (!latestKyc) {
        return null;
      }

      return {
        ...latestKyc,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          createdAt: user.createdAt,
          roles: user.roles.map((role) => ({ role: role.role }))
        }
      };
    })
    .filter(
      (
        entry
      ): entry is NonNullable<typeof entry> => entry !== null
    );

  const summary = latestEntries.reduce(
    (accumulator, entry) => {
      accumulator[entry.status.toLowerCase() as "pending" | "approved" | "rejected"] += 1;
      return accumulator;
    },
    {
      pending: 0,
      approved: 0,
      rejected: 0
    }
  );

  const filteredEntries = latestEntries.filter((entry) => entry.status === input.status);
  const total = filteredEntries.length;
  const pagedEntries = filteredEntries.slice((input.page - 1) * input.limit, input.page * input.limit);

  return {
    items: pagedEntries.map(buildKycQueueItem),
    summary,
    total,
    page: input.page,
    limit: input.limit,
    totalPages: Math.max(Math.ceil(total / input.limit), 1)
  };
}

export async function getUsers(actor: Actor, query: unknown) {
  ensureAdmin(actor);

  const input = usersQuerySchema.parse(query);

  const where: Prisma.UserWhereInput = {
    deletedAt: null,
    ...(input.q
      ? {
          OR: [
            { name: { contains: input.q, mode: "insensitive" } },
            { email: { contains: input.q, mode: "insensitive" } },
            { phone: { contains: input.q, mode: "insensitive" } }
          ]
        }
      : {}),
    ...(input.role
      ? {
          roles: {
            some: {
              role: input.role,
              isActive: true
            }
          }
        }
      : {}),
    ...(input.kycStatus
      ? {
          kycDocuments: {
            some: {
              status: input.kycStatus
            }
          }
        }
      : {}),
    ...(input.dateFrom && input.dateTo
      ? {
          createdAt: {
            gte: input.dateFrom,
            lte: input.dateTo
          }
        }
      : {})
  };

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      skip: (input.page - 1) * input.limit,
      take: input.limit,
      orderBy: {
        createdAt: "desc"
      },
      include: {
        roles: {
          where: { isActive: true },
          orderBy: {
            grantedAt: "asc"
          }
        },
        ownerBankDetail: {
          select: {
            id: true
          }
        },
        kycDocuments: {
          orderBy: {
            createdAt: "desc"
          }
        }
      }
    })
  ]);

  return {
    items: users.map((user) => {
      const latestKyc = user.kycDocuments[0] ?? null;

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        roles: user.roles.map((role) => role.role),
        ownerPayoutReady: Boolean(user.ownerBankDetail),
        kycStatus: getKycStatusSummary(user.kycDocuments),
        latestKyc: latestKyc
          ? {
              id: latestKyc.id,
              docType: latestKyc.docType,
              status: latestKyc.status,
              reviewedAt: latestKyc.reviewedAt?.toISOString() ?? null,
              rejectionReason: latestKyc.rejectionReason,
              createdAt: latestKyc.createdAt.toISOString()
            }
          : null,
        isFrozen: user.isFrozen,
        createdAt: user.createdAt.toISOString()
      };
    }),
    total,
    page: input.page,
    limit: input.limit,
    totalPages: Math.max(Math.ceil(total / input.limit), 1)
  };
}

export async function getUserById(actor: Actor, userId: string) {
  ensureAdmin(actor);

  const id = userIdSchema.parse(userId);
  const user = await prisma.user.findFirst({
    where: {
      id,
      deletedAt: null
    },
    include: {
      roles: {
        where: { isActive: true },
        orderBy: {
          grantedAt: "asc"
        }
      },
      ownerBankDetail: true,
      kycDocuments: {
        orderBy: {
          createdAt: "desc"
        },
        include: {
          reviewedBy: {
            select: {
              id: true,
              name: true
            }
          }
        }
      }
    }
  });

  if (!user) {
    throw new ServiceError(404, "User not found.");
  }

  const [toolsOwnedCount, renterOrdersCount, ownerOrdersCount] = await Promise.all([
    prisma.tool.count({
      where: {
        ownerId: user.id,
        deletedAt: null
      }
    }),
    prisma.order.count({
      where: {
        renterId: user.id
      }
    }),
    prisma.order.count({
      where: {
        ownerId: user.id
      }
    })
  ]);

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    isFrozen: user.isFrozen,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    roles: user.roles.map((role) => role.role),
    stats: {
      toolsOwnedCount,
      renterOrdersCount,
      ownerOrdersCount
    },
    ownerBankDetails: user.ownerBankDetail
      ? {
          accountHolderName: user.ownerBankDetail.accountHolderName,
          bankName: user.ownerBankDetail.bankName,
          accountNumber: user.ownerBankDetail.accountNumber,
          accountNumberMasked: maskAccountNumber(user.ownerBankDetail.accountNumber),
          ifscCode: user.ownerBankDetail.ifscCode,
          branchName: user.ownerBankDetail.branchName,
          upiId: user.ownerBankDetail.upiId,
          createdAt: user.ownerBankDetail.createdAt.toISOString(),
          updatedAt: user.ownerBankDetail.updatedAt.toISOString()
        }
      : null,
    kycDocuments: user.kycDocuments.map((doc) => ({
      id: doc.id,
      docType: doc.docType,
      docNumberMasked: maskKycDocumentNumber(doc.docNumberEncrypted),
      frontUrl: doc.frontUrl,
      backUrl: doc.backUrl,
      selfieUrl: doc.selfieUrl,
      status: doc.status,
      rejectionReason: doc.rejectionReason,
      reviewedAt: doc.reviewedAt?.toISOString() ?? null,
      reviewedBy: doc.reviewedBy
        ? {
            id: doc.reviewedBy.id,
            name: doc.reviewedBy.name
          }
        : null,
      createdAt: doc.createdAt.toISOString()
    }))
  };
}

export async function getOwnerPayouts(actor: Actor, query: unknown) {
  ensureAdmin(actor);

  const input = ownerPayoutsQuerySchema.parse(query);

  const where: Prisma.UserWhereInput = {
    deletedAt: null,
    roles: {
      some: {
        role: Role.OWNER,
        isActive: true
      }
    },
    ...(input.q
      ? {
          OR: [
            { name: { contains: input.q, mode: "insensitive" } },
            { email: { contains: input.q, mode: "insensitive" } },
            { phone: { contains: input.q, mode: "insensitive" } },
            {
              ownerBankDetail: {
                is: {
                  bankName: {
                    contains: input.q,
                    mode: "insensitive"
                  }
                }
              }
            },
            {
              ownerBankDetail: {
                is: {
                  accountHolderName: {
                    contains: input.q,
                    mode: "insensitive"
                  }
                }
              }
            }
          ]
        }
      : {}),
    ...(input.payoutStatus === "READY"
      ? {
          ownerBankDetail: {
            isNot: null
          }
        }
      : {}),
    ...(input.payoutStatus === "MISSING"
      ? {
          ownerBankDetail: {
            is: null
          }
        }
      : {})
  };

  const [total, owners, readyCount, missingCount] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      skip: (input.page - 1) * input.limit,
      take: input.limit,
      orderBy: {
        updatedAt: "desc"
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        createdAt: true,
        ownerBankDetail: true
      }
    }),
    prisma.user.count({
      where: {
        deletedAt: null,
        roles: {
          some: {
            role: Role.OWNER,
            isActive: true
          }
        },
        ownerBankDetail: {
          isNot: null
        }
      }
    }),
    prisma.user.count({
      where: {
        deletedAt: null,
        roles: {
          some: {
            role: Role.OWNER,
            isActive: true
          }
        },
        ownerBankDetail: {
          is: null
        }
      }
    })
  ]);

  const ownerIds = owners.map((owner) => owner.id);
  const [toolCounts, completedOrderStats] = ownerIds.length
    ? await Promise.all([
        prisma.tool.groupBy({
          by: ["ownerId"],
          where: {
            ownerId: {
              in: ownerIds
            },
            deletedAt: null
          },
          _count: {
            _all: true
          }
        }),
        prisma.order.groupBy({
          by: ["ownerId"],
          where: {
            ownerId: {
              in: ownerIds
            },
            status: "COMPLETED"
          },
          _count: {
            _all: true
          },
          _sum: {
            toolPrice: true,
            platformFeeOwner: true
          }
        })
      ])
    : [[], []];

  const toolCountMap = new Map(
    toolCounts.map((entry) => [entry.ownerId, entry._count._all])
  );
  const completedOrderMap = new Map(
    completedOrderStats.map((entry) => [
      entry.ownerId,
      {
        count: entry._count._all,
        netAmount: toNumber(entry._sum.toolPrice) - toNumber(entry._sum.platformFeeOwner)
      }
    ])
  );

  return {
    items: owners.map((owner) => {
      const payoutStats = completedOrderMap.get(owner.id) ?? {
        count: 0,
        netAmount: 0
      };

      return {
        id: owner.id,
        name: owner.name,
        email: owner.email,
        phone: owner.phone,
        avatarUrl: owner.avatarUrl,
        createdAt: owner.createdAt.toISOString(),
        toolsOwnedCount: toolCountMap.get(owner.id) ?? 0,
        completedOrdersCount: payoutStats.count,
        lifetimeNetEarnings: Number(payoutStats.netAmount.toFixed(2)),
        payoutDetailsReady: Boolean(owner.ownerBankDetail),
        payoutDetails: owner.ownerBankDetail
          ? {
              accountHolderName: owner.ownerBankDetail.accountHolderName,
              bankName: owner.ownerBankDetail.bankName,
              accountNumberMasked: maskAccountNumber(owner.ownerBankDetail.accountNumber),
              ifscCode: owner.ownerBankDetail.ifscCode,
              branchName: owner.ownerBankDetail.branchName,
              updatedAt: owner.ownerBankDetail.updatedAt.toISOString()
            }
          : null
      };
    }),
    summary: {
      ready: readyCount,
      missing: missingCount
    },
    total,
    page: input.page,
    limit: input.limit,
    totalPages: Math.max(Math.ceil(total / input.limit), 1)
  };
}

export async function approveKyc(
  actor: Actor,
  kycId: string,
  ipAddress?: string,
  userAgent?: string
) {
  ensureAdmin(actor);

  const id = userIdSchema.parse(kycId);
  const kyc = await prisma.kycDocument.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });

  if (!kyc) {
    throw new ServiceError(404, "KYC document not found.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.kycDocument.update({
      where: { id },
      data: {
        status: KycStatus.APPROVED,
        reviewedById: actor.id,
        reviewedAt: new Date(),
        rejectionReason: null
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "KYC_APPROVED",
        resourceType: "KYC_DOCUMENT",
        resourceId: id,
        oldValue: {
          status: kyc.status,
          rejectionReason: kyc.rejectionReason
        },
        newValue: {
          status: next.status
        },
        ipAddress,
        userAgent
      }
    });

    return next;
  });

  await createUserNotifications({
    userIds: [kyc.user.id],
    type: NotificationType.KYC,
    title: "KYC approved",
    body: "Your KYC has been approved! You can now access all platform features.",
    metadata: {
      path: "/app/kyc",
      kycId: updated.id,
      status: updated.status
    }
  });

  return {
    id: updated.id,
    status: updated.status,
    reviewedAt: updated.reviewedAt?.toISOString() ?? null,
    userName: kyc.user.name
  };
}

export async function rejectKyc(
  actor: Actor,
  kycId: string,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureAdmin(actor);

  const id = userIdSchema.parse(kycId);
  const { reason } = kycRejectSchema.parse(payload);
  const kyc = await prisma.kycDocument.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });

  if (!kyc) {
    throw new ServiceError(404, "KYC document not found.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.kycDocument.update({
      where: { id },
      data: {
        status: KycStatus.REJECTED,
        reviewedById: actor.id,
        reviewedAt: new Date(),
        rejectionReason: reason
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "KYC_REJECTED",
        resourceType: "KYC_DOCUMENT",
        resourceId: id,
        oldValue: {
          status: kyc.status,
          rejectionReason: kyc.rejectionReason
        },
        newValue: {
          status: next.status,
          rejectionReason: next.rejectionReason
        },
        ipAddress,
        userAgent
      }
    });

    return next;
  });

  await createUserNotifications({
    userIds: [kyc.user.id],
    type: NotificationType.KYC,
    title: "KYC rejected",
    body: `Your KYC submission was rejected. Reason: ${updated.rejectionReason}`,
    metadata: {
      path: "/app/kyc",
      kycId: updated.id,
      status: updated.status
    }
  });

  return {
    id: updated.id,
    status: updated.status,
    rejectionReason: updated.rejectionReason,
    reviewedAt: updated.reviewedAt?.toISOString() ?? null,
    userName: kyc.user.name
  };
}

export async function freezeUser(
  actor: Actor,
  userId: string,
  ipAddress?: string,
  userAgent?: string
) {
  ensureAdmin(actor);

  const id = userIdSchema.parse(userId);
  if (id === actor.id) {
    throw new ServiceError(400, "Admins cannot freeze their own account.");
  }

  const user = await prisma.user.findFirst({
    where: {
      id,
      deletedAt: null
    }
  });

  if (!user) {
    throw new ServiceError(404, "User not found.");
  }

  if (user.isFrozen) {
    return {
      id: user.id,
      isFrozen: user.isFrozen
    };
  }

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.user.update({
      where: { id },
      data: {
        isFrozen: true
      }
    });

    await tx.refreshToken.updateMany({
      where: {
        userId: id,
        revokedAt: null
      },
      data: {
        revokedAt: new Date()
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "USER_FROZEN",
        resourceType: "USER",
        resourceId: id,
        oldValue: {
          isFrozen: user.isFrozen
        },
        newValue: {
          isFrozen: next.isFrozen
        },
        ipAddress,
        userAgent
      }
    });

    return next;
  });

  return {
    id: updated.id,
    isFrozen: updated.isFrozen
  };
}

export async function unfreezeUser(
  actor: Actor,
  userId: string,
  ipAddress?: string,
  userAgent?: string
) {
  ensureAdmin(actor);

  const id = userIdSchema.parse(userId);
  const user = await prisma.user.findFirst({
    where: {
      id,
      deletedAt: null
    }
  });

  if (!user) {
    throw new ServiceError(404, "User not found.");
  }

  if (!user.isFrozen) {
    return {
      id: user.id,
      isFrozen: user.isFrozen
    };
  }

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.user.update({
      where: { id },
      data: {
        isFrozen: false
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "USER_UNFROZEN",
        resourceType: "USER",
        resourceId: id,
        oldValue: {
          isFrozen: user.isFrozen
        },
        newValue: {
          isFrozen: next.isFrozen
        },
        ipAddress,
        userAgent
      }
    });

    return next;
  });

  return {
    id: updated.id,
    isFrozen: updated.isFrozen
  };
}
