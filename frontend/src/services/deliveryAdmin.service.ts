import api from "./api";

export interface DeliveryAgentItem {
  id: string;
  name: string;
  email: string;
  status: "ONLINE" | "OFFLINE";
  activeJobsCount: number;
  rating: number;
  currentLat: number;
  currentLng: number;
  lastSeenAt: string | null;
}

export interface DeliveryJobItem {
  id: string;
  orderId: string;
  orderStatus: string;
  tool: {
    id: string;
    name: string;
  };
  agent: {
    id: string;
    name: string;
    email: string;
  } | null;
  status: string;
  pickup: {
    address: string;
    lat: number;
    lng: number;
  };
  dropoff: {
    address: string;
    lat: number;
    lng: number;
  };
  distanceKm: number;
  charge: number;
  assignedAt: string | null;
  updatedAt: string;
  createdAt: string;
}

export interface DeliveryJobsResponse {
  summary: {
    onlineAgents: number;
    offlineAgents: number;
    activeJobs: number;
  };
  agents: DeliveryAgentItem[];
  jobs: DeliveryJobItem[];
}

export async function getDeliveryJobs() {
  const { data } = await api.get<DeliveryJobsResponse>("/api/admin/delivery/jobs");
  return data;
}

export async function assignDeliveryAgent(deliveryJobId: string, agentId: string) {
  const { data } = await api.patch(`/api/admin/delivery/jobs/${deliveryJobId}/assign`, {
    agentId
  });
  return data;
}
