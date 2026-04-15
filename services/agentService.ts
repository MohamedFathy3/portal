import { registerAppStateReset } from "@/lib/appStateReset";
import { apiClient } from "@/lib/api/client";
import { getSessionToken } from "@/lib/session";
import type { ShipmentApiItem } from "@/types/shipment";
import { mapShipmentStatus } from "@/lib/statusMapper";

type AgentApiCountry = {
  id?: number;
  name?: string;
};

type AgentApiItem = {
  id?: string | number;
  name?: string | null;
  email?: string | null;
  company?: string | null;
  location?: string | null;
  phone_number?: string | null;
  active?: boolean | null;
  country?: AgentApiCountry | string | null;
  shipments?: ShipmentApiItem[] | null;
};

type AgentIndexResponse = {
  data?: AgentApiItem[] | null;
  message?: string;
};

type AgentDetailsResponse = {
  data?: AgentApiItem | null;
  message?: string;
};

type CreateAgentPayload = {
  name: string;
  company: string;
  email: string;
  phone_number: string;
  country_id: number;
  location: string;
};

export type CreateAgentInput = {
  name: string;
  company: string;
  email: string;
  phone_number: string;
  country_id: number;
  location: string;
};

export type AgentUI = {
  id: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  country: string;
  status: "Active" | "Inactive";
  activeShipments: number;
  company?: string;
};

export type AgentShipmentUI = {
  id: string;
  blNumber: string;
  route: string;
  status: string;
  createdAt: string;
};

export type AgentDetailsUI = AgentUI & {
  shipments: AgentShipmentUI[];
};

type AgentsCache = {
  data: AgentUI[];
  token: string;
};

const API_BASE = process.env.NEXT_PUBLIC_API_URL?.trim();
const AGENTS_PATH = "/api/agent/index";
const AGENT_PATH = "/api/agent";

let agentsCache: AgentsCache | null = null;
let agentsInflight: Promise<AgentUI[]> | null = null;
const agentDetailsCache = new Map<string, AgentDetailsUI>();
const agentDetailsInflight = new Map<string, Promise<AgentDetailsUI>>();
const rawAgentShipmentsCache = new Map<string, ShipmentApiItem[]>();
const agentDetailsListeners = new Set<(id: string) => void>();

function getEndpoint(pathname: string) {
  return API_BASE ? new URL(pathname, API_BASE).toString() : pathname;
}

function getTokenOrThrow() {
  const token = getSessionToken();
  if (!token) {
    throw new Error("Missing authorization token.");
  }
  return token;
}

function readCountryName(country: AgentApiItem["country"]) {
  if (typeof country === "string") {
    return country;
  }

  return country?.name ?? "";
}

function normalizeRawStatus(status: string) {
  return status.trim().toLowerCase().replaceAll(" ", "_");
}

function isDeliveredStatus(status: string | null | undefined) {
  return normalizeRawStatus(String(status ?? "")) === "delivered";
}

function mapAgentToUI(agent: AgentApiItem): AgentUI {
  const shipments = Array.isArray(agent.shipments) ? agent.shipments : [];

  return {
    id: String(agent.id ?? ""),
    name: agent.name?.trim() || "-",
    email: agent.email?.trim() || "-",
    phone: agent.phone_number?.trim() || "-",
    location: agent.location?.trim() || "-",
    country: readCountryName(agent.country) || "-",
    status: agent.active ? "Active" : "Inactive",
    activeShipments: shipments.filter((shipment) => !isDeliveredStatus(shipment.status)).length,
    company: agent.company?.trim() || undefined,
  };
}

export function normalizeAgentToUI(agent: AgentApiItem) {
  return mapAgentToUI(agent);
}

function mapShipmentToUI(shipment: ShipmentApiItem): AgentShipmentUI {
  return {
    id: String(shipment.id ?? ""),
    blNumber: shipment.bl_number?.trim() || "-",
    route: `${shipment.pol_city?.trim() || "-"} \u2192 ${shipment.pod_city?.trim() || "-"}`,
    status: mapShipmentStatus(shipment.status?.trim() || "draft"),
    createdAt: shipment.created_at || shipment.createdAt || "",
  };
}

function mapAgentDetailsToUI(agent: AgentApiItem): AgentDetailsUI {
  const base = mapAgentToUI(agent);
  const shipments = Array.isArray(agent.shipments) ? agent.shipments.map(mapShipmentToUI) : [];

  return {
    ...base,
    shipments: shipments.sort((left, right) => {
      return new Date(right.createdAt || 0).getTime() - new Date(left.createdAt || 0).getTime();
    }),
  };
}

async function requestAgents(token: string) {
  const payload = await apiClient<AgentIndexResponse>(getEndpoint(AGENTS_PATH), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({}),
    fallbackMessage: "Unable to load agents right now.",
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

async function requestAgentById(id: string, token: string) {
  const payload = await apiClient<AgentDetailsResponse>(getEndpoint(`${AGENT_PATH}/${id}`), {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    fallbackMessage: "Unable to load agent details right now.",
  });

  if (!payload.data || typeof payload.data !== "object") {
    throw new Error("Agent not found.");
  }

  return payload.data;
}

function emitAgentDetailsChange(id: string) {
  for (const listener of agentDetailsListeners) {
    listener(id);
  }
}

export function invalidateAgentsCache() {
  agentsCache = null;
  agentsInflight = null;
}

export function invalidateAgentDetailsCache(id?: string) {
  if (!id) {
    agentDetailsCache.clear();
    agentDetailsInflight.clear();
    rawAgentShipmentsCache.clear();
    return;
  }

  agentDetailsCache.delete(id);
  agentDetailsInflight.delete(id);
  rawAgentShipmentsCache.delete(id);
  emitAgentDetailsChange(id);
}

registerAppStateReset(() => {
  invalidateAgentsCache();
  invalidateAgentDetailsCache();
});

export function getCachedAgentDetails(id: string) {
  return agentDetailsCache.get(id) ?? null;
}

export function subscribeToAgentDetailsCache(listener: (id: string) => void) {
  agentDetailsListeners.add(listener);
  return () => {
    agentDetailsListeners.delete(listener);
  };
}

export function getCachedAgentShipment(agentId: string, shipmentId: string) {
  const shipments = rawAgentShipmentsCache.get(agentId) ?? [];
  return shipments.find((shipment) => String(shipment.id ?? "") === shipmentId) ?? null;
}

function syncAgentStatus(id: string, active: boolean) {
  if (agentsCache) {
    agentsCache = {
      ...agentsCache,
      data: agentsCache.data.map((agent) =>
        agent.id === id ? { ...agent, status: active ? "Active" : "Inactive" } : agent
      ),
    };
  }

  const cachedDetails = agentDetailsCache.get(id);
  if (cachedDetails) {
    agentDetailsCache.set(id, {
      ...cachedDetails,
      status: active ? "Active" : "Inactive",
    });
    emitAgentDetailsChange(id);
  }
}

function syncAgentShipmentsInCaches(shipmentId: string, status: string) {
  for (const [agentId, shipments] of rawAgentShipmentsCache.entries()) {
    const hasShipment = shipments.some((shipment) => String(shipment.id ?? "") === shipmentId);
    if (!hasShipment) continue;

    const nextShipments = shipments.map((shipment) =>
      String(shipment.id ?? "") === shipmentId ? { ...shipment, status } : shipment
    );
    rawAgentShipmentsCache.set(agentId, nextShipments);

    if (agentsCache) {
      agentsCache = {
        ...agentsCache,
        data: agentsCache.data.map((agent) =>
          agent.id === agentId
            ? {
                ...agent,
                activeShipments: nextShipments.filter((shipment) => !isDeliveredStatus(shipment.status)).length,
              }
            : agent
        ),
      };
    }

    const details = agentDetailsCache.get(agentId);
    if (details) {
      agentDetailsCache.set(agentId, {
        ...details,
        shipments: details.shipments.map((shipment) =>
          shipment.id === shipmentId ? { ...shipment, status: mapShipmentStatus(status) } : shipment
        ),
        activeShipments: nextShipments.filter((shipment) => !isDeliveredStatus(shipment.status)).length,
      });
      emitAgentDetailsChange(agentId);
    }
  }
}

export function syncShipmentStatusAcrossAgentCaches(shipmentId: string, status: string) {
  syncAgentShipmentsInCaches(shipmentId, status);
}

export function updateAgentStatusInCache(id: string, active: boolean) {
  syncAgentStatus(id, active);
}

export async function fetchAgents(forceRefresh = false) {
  const token = getTokenOrThrow();

  if (!forceRefresh && agentsCache?.token === token) {
    return agentsCache.data;
  }

  if (!forceRefresh && agentsInflight) {
    return agentsInflight;
  }

  agentsInflight = requestAgents(token)
    .then((agents) => {
      const mapped = agents.map(mapAgentToUI);
      if (getSessionToken() !== token) {
        return mapped;
      }

      agentsCache = { data: mapped, token };
      for (const agent of agents) {
        const id = String(agent.id ?? "");
        if (!id) continue;
        rawAgentShipmentsCache.set(id, Array.isArray(agent.shipments) ? agent.shipments : []);
        agentDetailsCache.set(id, mapAgentDetailsToUI(agent));
        emitAgentDetailsChange(id);
      }

      return mapped;
    })
    .finally(() => {
      agentsInflight = null;
    });

  return agentsInflight;
}

export async function fetchAgentById(id: string, forceRefresh = false) {
  if (!id) {
    throw new Error("Agent ID is required.");
  }

  if (!forceRefresh) {
    const cached = agentDetailsCache.get(id);
    if (cached) {
      return cached;
    }

    const inflight = agentDetailsInflight.get(id);
    if (inflight) {
      return inflight;
    }
  }

  const token = getTokenOrThrow();
  const request = requestAgentById(id, token)
    .then((agent) => {
      const mapped = mapAgentDetailsToUI(agent);
      if (getSessionToken() !== token) {
        return mapped;
      }

      agentDetailsCache.set(id, mapped);
      rawAgentShipmentsCache.set(id, Array.isArray(agent.shipments) ? agent.shipments : []);
      emitAgentDetailsChange(id);
      return mapped;
    })
    .finally(() => {
      agentDetailsInflight.delete(id);
    });

  agentDetailsInflight.set(id, request);
  return request;
}

export async function createAgent(data: CreateAgentInput) {
  const token = getTokenOrThrow();

  const payload: CreateAgentPayload = {
    name: data.name.trim(),
    company: data.company.trim(),
    email: data.email.trim(),
    phone_number: data.phone_number.trim(),
    country_id: data.country_id,
    location: data.location.trim(),
  };

  const result = await apiClient<{ data?: AgentApiItem | null; message?: string }>(
    getEndpoint(AGENT_PATH),
    {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    fallbackMessage: "Unable to create agent right now.",
    }
  );

  const createdAgent = result.data;
  const createdId = createdAgent?.id;
  if (createdId === undefined || createdId === null || !createdAgent) {
    throw new Error("Agent created but no ID was returned.");
  }

  const mappedAgent = mapAgentToUI(createdAgent);

  if (agentsCache) {
    agentsCache = {
      data: [mappedAgent, ...agentsCache.data.filter((agent) => agent.id !== mappedAgent.id)],
      token,
    };
  }

  agentDetailsCache.set(String(createdId), mapAgentDetailsToUI(createdAgent));
  rawAgentShipmentsCache.set(String(createdId), Array.isArray(createdAgent.shipments) ? createdAgent.shipments : []);
  emitAgentDetailsChange(String(createdId));

  return mappedAgent;
}

export async function toggleAgentStatus(id: string) {
  const token = getTokenOrThrow();
  const payload = await apiClient<{
    data?: { active?: boolean | null } | null;
    active?: boolean | null;
    message?: string;
  }>(getEndpoint(`${AGENT_PATH}/${id}/active`), {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    fallbackMessage: "Unable to update agent status right now.",
  });

  const nextActive =
    typeof payload.data?.active === "boolean"
      ? payload.data.active
      : typeof payload.active === "boolean"
        ? payload.active
        : null;

  if (typeof nextActive === "boolean") {
    syncAgentStatus(id, nextActive);
  }

  return nextActive;
}
