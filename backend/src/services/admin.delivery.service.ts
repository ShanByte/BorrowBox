import { DeliveryStatus, Prisma } from "@prisma/client";
import { z } from "zod";

import { getDeliveryOnlineStatus } from "../utils/delivery-presence";
import { createAdminNotifications } from "../utils/notifications";
import { prisma } from "../utils/prisma";
import { emitDeliveryUpdate } from "../utils/socket";
import { ServiceError } from "../utils/service-error";

type Actor = {
  id: string;
  roles: string[];
};

const assignDeliveryAgentSchema = z.object({
  agentId: z.string().uuid()
});

const ACTIVE_DELIVERY_STATUSES: DeliveryStatus[] = [
  DeliveryStatus.UNASSIGNED,
  DeliveryStatus.ASSIGNED,
  DeliveryStatus.PICKED_UP,
  DeliveryStatus.IN_TRANSIT,
  DeliveryStatus.DELIVERED,
  DeliveryStatus.RETURN_PICKED
];

function ensureAdmin(actor: Actor): void {
  if (!actor.roles.includes("ADMIN")) {
    throw new ServiceError(403, "Forbidden");
  }
}

function toNumber(value: Prisma.Decimal | number | null | undefined): number {
  if (value === null || value === undefined) {
    return 0;
  }

  return Number(value);
}

function getAgentHashOffset(input: string): number {
  return Array.from(input).reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

function getFallbackAgentCoordinates(agentId: string) {
  const hash = getAgentHashOffset(agentId);
  const latOffset = ((hash % 9) - 4) * 0.008;
  const lngOffset = (((hash >> 3) % 9) - 4) * 0.008;

  return {
    lat: Number((18.5204 + latOffset).toFixed(4)),
    lng: Number((73.8567 + lngOffset).toFixed(4))
  };
}

function getAgentCoordinates(
  job: {
    status: DeliveryStatus;
    pickupLat: Prisma.Decimal | number;
    pickupLng: Prisma.Decimal | number;
    dropoffLat: Prisma.Decimal | number;
    dropoffLng: Prisma.Decimal | number;
  } | null,
  agentId: string,
  currentLat: Prisma.Decimal | number | null,
  currentLng: Prisma.Decimal | number | null
) {
  if (job) {
    if (job.status === DeliveryStatus.UNASSIGNED || job.status === DeliveryStatus.ASSIGNED) {
      return {
        lat: toNumber(job.pickupLat),
        lng: toNumber(job.pickupLng)
      };
    }

    return {
      lat: toNumber(job.dropoffLat),
      lng: toNumber(job.dropoffLng)
    };
  }

  if (currentLat !== null && currentLat !== undefined && currentLng !== null && currentLng !== undefined) {
    return {
      lat: toNumber(currentLat),
      lng: toNumber(currentLng)
    };
  }

  return getFallbackAgentCoordinates(agentId);
}

export async function getDeliveryJobs(actor: Actor) {
  ensureAdmin(actor);

  const [jobs, agents, agentReviews] = await Promise.all([
    prisma.deliveryJob.findMany({
      orderBy: {
        updatedAt: "desc"
      },
      include: {
        order: {
          select: {
            id: true,
            status: true,
            tool: {
              select: {
                id: true,
                name: true
              }
            }
          }
        },
        agent: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    }),
    prisma.user.findMany({
      where: {
        deletedAt: null,
        roles: {
          some: {
            role: "DELIVERY_AGENT",
            isActive: true
          }
        }
      },
      select: {
        id: true,
        name: true,
        email: true,
        isDeliveryOnline: true,
        deliveryLastSeenAt: true,
        deliveryCurrentLat: true,
        deliveryCurrentLng: true,
        deliveryJobsAsAgent: {
          where: {
            status: {
              in: ACTIVE_DELIVERY_STATUSES
            }
          },
          orderBy: {
            updatedAt: "desc"
          },
          select: {
            id: true,
            status: true,
            pickupLat: true,
            pickupLng: true,
            dropoffLat: true,
            dropoffLng: true
          }
        }
      }
    }),
    prisma.review.findMany({
      where: {
        reviewee: {
          roles: {
            some: {
              role: "DELIVERY_AGENT",
              isActive: true
            }
          }
        }
      },
      select: {
        revieweeId: true,
        rating: true
      }
    })
  ]);

  const ratingMap = new Map<string, { count: number; sum: number }>();
  for (const review of agentReviews) {
    const current = ratingMap.get(review.revieweeId) ?? { count: 0, sum: 0 };
    current.count += 1;
    current.sum += review.rating;
    ratingMap.set(review.revieweeId, current);
  }

  const serializedAgents = agents.map((agent) => {
    const lastSeenAt = agent.deliveryLastSeenAt ?? null;
    const activeJob = agent.deliveryJobsAsAgent[0] ?? null;
    const coordinates = getAgentCoordinates(
      activeJob,
      agent.id,
      agent.deliveryCurrentLat,
      agent.deliveryCurrentLng
    );
    const rating = ratingMap.get(agent.id);

    return {
      id: agent.id,
      name: agent.name,
      email: agent.email,
      status: getDeliveryOnlineStatus(agent.isDeliveryOnline, lastSeenAt),
      activeJobsCount: agent.deliveryJobsAsAgent.length,
      rating: rating ? Number((rating.sum / rating.count).toFixed(1)) : 0,
      currentLat: coordinates.lat,
      currentLng: coordinates.lng,
      lastSeenAt: lastSeenAt?.toISOString() ?? null
    };
  });

  return {
    summary: {
      onlineAgents: serializedAgents.filter((agent) => agent.status === "ONLINE").length,
      offlineAgents: serializedAgents.filter((agent) => agent.status === "OFFLINE").length,
      activeJobs: jobs.filter((job) => ACTIVE_DELIVERY_STATUSES.includes(job.status)).length
    },
    agents: serializedAgents,
    jobs: jobs.map((job) => ({
      id: job.id,
      orderId: job.orderId,
      orderStatus: job.order.status,
      tool: {
        id: job.order.tool.id,
        name: job.order.tool.name
      },
      agent: job.agent
        ? {
            id: job.agent.id,
            name: job.agent.name,
            email: job.agent.email
          }
        : null,
      status: job.status,
      pickup: {
        address: job.pickupAddress,
        lat: toNumber(job.pickupLat),
        lng: toNumber(job.pickupLng)
      },
      dropoff: {
        address: job.dropoffAddress,
        lat: toNumber(job.dropoffLat),
        lng: toNumber(job.dropoffLng)
      },
      distanceKm: toNumber(job.distanceKm),
      charge: toNumber(job.charge),
      assignedAt: job.assignedAt?.toISOString() ?? null,
      updatedAt: job.updatedAt.toISOString(),
      createdAt: job.createdAt.toISOString()
    }))
  };
}

export async function assignDeliveryAgent(
  actor: Actor,
  deliveryJobId: string,
  payload: unknown,
  ipAddress?: string,
  userAgent?: string
) {
  ensureAdmin(actor);

  const id = z.string().uuid().parse(deliveryJobId);
  const input = assignDeliveryAgentSchema.parse(payload);
  const [job, agent] = await Promise.all([
    prisma.deliveryJob.findUnique({
      where: { id },
      include: {
        order: {
          select: {
            id: true,
            tool: {
              select: {
                name: true
              }
            }
          }
        }
      }
    }),
    prisma.user.findFirst({
      where: {
        id: input.agentId,
        deletedAt: null,
        roles: {
          some: {
            role: "DELIVERY_AGENT",
            isActive: true
          }
        }
      },
      select: {
        id: true,
        name: true,
        email: true
      }
    })
  ]);

  if (!job) {
    throw new ServiceError(404, "Delivery job not found.");
  }

  if (!agent) {
    throw new ServiceError(404, "Delivery agent not found.");
  }

  const updatedJob = await prisma.$transaction(async (tx) => {
    const nextJob = await tx.deliveryJob.update({
      where: { id },
      data: {
        agentId: agent.id,
        status: job.status === DeliveryStatus.UNASSIGNED ? DeliveryStatus.ASSIGNED : job.status,
        assignedAt: job.assignedAt ?? new Date()
      },
      include: {
        order: {
          select: {
            id: true,
            tool: {
              select: {
                name: true
              }
            }
          }
        },
        agent: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "DELIVERY_AGENT_ASSIGNED",
        resourceType: "DELIVERY_JOB",
        resourceId: id,
        oldValue: {
          agentId: job.agentId,
          status: job.status
        },
        newValue: {
          agentId: agent.id,
          status: nextJob.status
        },
        ipAddress,
        userAgent
      }
    });

    return nextJob;
  });

  await createAdminNotifications({
    type: "DELIVERY",
    title: "Delivery job assigned",
    body: `${agent.name} was assigned to ${updatedJob.order.tool.name}.`,
    metadata: {
      path: "/delivery",
      deliveryJobId: updatedJob.id,
      orderId: updatedJob.order.id
    }
  });

  emitDeliveryUpdate({
    deliveryJobId: updatedJob.id,
    orderId: updatedJob.order.id,
    agentId: updatedJob.agent?.id ?? null,
    status: updatedJob.status,
    updatedAt: updatedJob.updatedAt.toISOString()
  });

  return {
    id: updatedJob.id,
    status: updatedJob.status,
    agent: updatedJob.agent
  };
}
