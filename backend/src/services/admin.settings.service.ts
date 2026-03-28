import { Prisma, Role } from "@prisma/client";
import { z } from "zod";

import { createAdminNotifications } from "../utils/notifications";
import {
  getEffectivePlatformSettings,
  getPlatformSettingKeys,
  getPlatformSettingsSnapshot
} from "../utils/platform-settings";
import { prisma } from "../utils/prisma";
import { ServiceError } from "../utils/service-error";

type Actor = {
  id: string;
  roles: string[];
};

const updateSettingsSchema = z
  .object({
    platformFeeRenter: z.coerce.number().min(0).max(100).optional(),
    platformFeeOwner: z.coerce.number().min(0).max(100).optional(),
    kycRequired: z.coerce.boolean().optional(),
    maintenanceMode: z.coerce.boolean().optional(),
    deliveryBaseCharge: z.coerce.number().min(0).max(10000).optional(),
    deliveryBaseDistanceKm: z.coerce.number().min(0).max(500).optional(),
    deliveryPerKmRate: z.coerce.number().min(0).max(1000).optional()
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one setting must be provided."
  });

const addAdminSchema = z.object({
  email: z.string().trim().email()
});

const auditLogsQuerySchema = z.object({
  q: z.string().trim().min(1).optional(),
  actorId: z.string().uuid().optional(),
  resourceType: z.string().trim().min(1).max(100).optional(),
  action: z.string().trim().min(1).max(100).optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20)
}).superRefine((value, ctx) => {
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

function ensureAdmin(actor: Actor): void {
  if (!actor.roles.includes("ADMIN")) {
    throw new ServiceError(403, "Forbidden");
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function buildAdminList(currentActorId: string) {
  const admins = await prisma.user.findMany({
    where: {
      deletedAt: null,
      roles: {
        some: {
          role: Role.ADMIN,
          isActive: true
        }
      }
    },
    orderBy: {
      createdAt: "asc"
    },
    select: {
      id: true,
      name: true,
      email: true,
      refreshTokens: {
        orderBy: {
          createdAt: "desc"
        },
        take: 1,
        select: {
          createdAt: true
        }
      }
    }
  });

  return admins.map((admin) => ({
    id: admin.id,
    name: admin.name,
    email: admin.email,
    lastLogin: admin.refreshTokens[0]?.createdAt.toISOString() ?? null,
    isCurrentUser: admin.id === currentActorId
  }));
}

export async function getSettings(actor: Actor) {
  ensureAdmin(actor);

  const [settings, admins] = await Promise.all([
    getPlatformSettingsSnapshot(),
    buildAdminList(actor.id)
  ]);

  return {
    settings,
    admins
  };
}

export async function updateSettings(
  actor: Actor,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureAdmin(actor);

  const input = updateSettingsSchema.parse(payload);
  const currentValues = await getEffectivePlatformSettings();
  const admin = await prisma.user.findUnique({
    where: { id: actor.id },
    select: {
      id: true,
      name: true,
      email: true
    }
  });

  if (!admin) {
    throw new ServiceError(404, "Admin user not found.");
  }

  const changes = getPlatformSettingKeys()
    .filter((key) => key in input)
    .map((key) => ({
      key,
      previousValue: currentValues[key],
      nextValue: input[key]
    }))
    .filter((entry) => entry.nextValue !== undefined && entry.previousValue !== entry.nextValue);

  if (changes.length === 0) {
    return getSettings(actor);
  }

  await prisma.$transaction(async (tx) => {
    for (const change of changes) {
      await tx.platformSetting.upsert({
        where: {
          key: change.key
        },
        create: {
          key: change.key,
          value: change.nextValue as Prisma.InputJsonValue,
          updatedById: actor.id
        },
        update: {
          value: change.nextValue as Prisma.InputJsonValue,
          updatedById: actor.id
        }
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "PLATFORM_SETTING_UPDATED",
          resourceType: "PLATFORM_SETTING",
          resourceId: change.key,
          oldValue: {
            value: change.previousValue
          },
          newValue: {
            value: change.nextValue
          },
          ipAddress,
          userAgent
        }
      });
    }
  });

  await createAdminNotifications({
    type: "SYSTEM",
    title: "Platform settings updated",
    body: `${admin.name} updated ${changes.length} platform setting${changes.length > 1 ? "s" : ""}.`,
    metadata: {
      path: "/settings",
      changedKeys: changes.map((change) => change.key)
    }
  });

  return getSettings(actor);
}

export async function addAdmin(
  actor: Actor,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureAdmin(actor);

  const input = addAdminSchema.parse(payload);
  const email = normalizeEmail(input.email);
  const user = await prisma.user.findFirst({
    where: {
      email: {
        equals: email,
        mode: "insensitive"
      },
      deletedAt: null
    }
  });

  if (!user) {
    throw new ServiceError(404, "User with this email was not found.");
  }

  const existingRole = await prisma.userRole.findFirst({
    where: {
      userId: user.id,
      role: Role.ADMIN,
      isActive: true
    }
  });

  if (!existingRole) {
    await prisma.$transaction(async (tx) => {
      await tx.userRole.create({
        data: {
          userId: user.id,
          role: Role.ADMIN
        }
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "ADMIN_GRANTED",
          resourceType: "USER",
          resourceId: user.id,
          oldValue: {
            isAdmin: false
          },
          newValue: {
            isAdmin: true
          },
          ipAddress,
          userAgent
        }
      });
    });

    await createAdminNotifications({
      type: "SYSTEM",
      title: "Admin access granted",
      body: `${user.name} now has admin access.`,
      metadata: {
        path: "/settings",
        userId: user.id
      }
    });
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email
  };
}

export async function revokeAdmin(
  actor: Actor,
  userId: string,
  ipAddress?: string,
  userAgent?: string
) {
  ensureAdmin(actor);

  const id = z.string().uuid().parse(userId);
  if (id === actor.id) {
    throw new ServiceError(400, "You cannot revoke your own admin access.");
  }

  const adminCount = await prisma.userRole.count({
    where: {
      role: Role.ADMIN,
      isActive: true
    }
  });

  if (adminCount <= 1) {
    throw new ServiceError(400, "At least one active admin must remain.");
  }

  const adminUser = await prisma.user.findFirst({
    where: {
      id,
      deletedAt: null
    },
    select: {
      id: true,
      name: true
    }
  });

  if (!adminUser) {
    throw new ServiceError(404, "Admin user not found.");
  }

  const updatedRole = await prisma.$transaction(async (tx) => {
    const role = await tx.userRole.findFirst({
      where: {
        userId: id,
        role: Role.ADMIN,
        isActive: true
      }
    });

    if (!role) {
      throw new ServiceError(404, "Active admin role not found.");
    }

    const nextRole = await tx.userRole.update({
      where: {
        id: role.id
      },
      data: {
        isActive: false,
        revokedAt: new Date()
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "ADMIN_REVOKED",
        resourceType: "USER",
        resourceId: id,
        oldValue: {
          isAdmin: true
        },
        newValue: {
          isAdmin: false
        },
        ipAddress,
        userAgent
      }
    });

    return nextRole;
  });

  await createAdminNotifications({
    type: "SYSTEM",
    title: "Admin access revoked",
    body: `${adminUser.name} no longer has admin access.`,
    metadata: {
      path: "/settings",
      userId: adminUser.id
    }
  });

  return {
    id: adminUser.id,
    revokedAt: updatedRole.revokedAt?.toISOString() ?? null
  };
}

export async function getAuditLogs(actor: Actor, query: unknown) {
  ensureAdmin(actor);

  const input = auditLogsQuerySchema.parse(query);
  const where: Prisma.AuditLogWhereInput = {
    ...(input.actorId ? { actorId: input.actorId } : {}),
    ...(input.resourceType ? { resourceType: input.resourceType } : {}),
    ...(input.action ? { action: input.action } : {}),
    ...(input.dateFrom && input.dateTo
      ? {
          createdAt: {
            gte: input.dateFrom,
            lte: input.dateTo
          }
        }
      : {}),
    ...(input.q
      ? {
          OR: [
            {
              action: {
                contains: input.q,
                mode: "insensitive"
              }
            },
            {
              resourceType: {
                contains: input.q,
                mode: "insensitive"
              }
            },
            {
              resourceId: {
                contains: input.q,
                mode: "insensitive"
              }
            },
            {
              actor: {
                name: {
                  contains: input.q,
                  mode: "insensitive"
                }
              }
            },
            {
              actor: {
                email: {
                  contains: input.q,
                  mode: "insensitive"
                }
              }
            }
          ]
        }
      : {})
  };

  const [total, logs] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      include: {
        actor: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      },
      skip: (input.page - 1) * input.limit,
      take: input.limit
    })
  ]);

  return {
    items: logs.map((log) => ({
      id: log.id,
      actor: log.actor,
      action: log.action,
      resourceType: log.resourceType,
      resourceId: log.resourceId,
      oldValue: log.oldValue,
      newValue: log.newValue,
      ipAddress: log.ipAddress,
      userAgent: log.userAgent,
      createdAt: log.createdAt.toISOString()
    })),
    total,
    page: input.page,
    limit: input.limit,
    totalPages: Math.max(Math.ceil(total / input.limit), 1)
  };
}
