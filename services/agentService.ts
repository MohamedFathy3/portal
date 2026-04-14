import { getCountries } from "@/lib/api/country";
import { getSessionToken } from "@/lib/session";
import { COUNTRY_OPTIONS, getCountryOptionByCode, matchesCountryName } from "@/lib/countries";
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
  countryCode: string;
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
let countriesCache: { id: number; name: string }[] | null = null;
let countriesInflight: Promise<{ id: number; name: string }[]> | null = null;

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

async function parseApiResponse<T extends { message?: string }>(
  response: Response,
  fallbackMessage: string
): Promise<T> {
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof payload === "object" &&
      payload !== null &&
      "message" in payload &&
      typeof payload.message === "string"
        ? payload.message
        : fallbackMessage;

    throw new Error(message);
  }

  return (payload ?? {}) as T;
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
  const response = await fetch(getEndpoint(AGENTS_PATH), {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({}),
  });

  const payload = await parseApiResponse<AgentIndexResponse>(response, "Failed to load agents.");
  return Array.isArray(payload.data) ? payload.data : [];
}

async function requestAgentById(id: string, token: string) {
  const response = await fetch(getEndpoint(`${AGENT_PATH}/${id}`), {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const payload = await parseApiResponse<AgentDetailsResponse>(
    response,
    "Failed to load agent details."
  );

  if (!payload.data || typeof payload.data !== "object") {
    throw new Error("Agent not found.");
  }

  return payload.data;
}

async function loadCountries(token: string) {
  if (countriesCache) {
    return countriesCache;
  }

  if (countriesInflight) {
    return countriesInflight;
  }

  countriesInflight = getCountries(token)
    .then((countries) => {
      countriesCache = countries;
      return countries;
    })
    .finally(() => {
      countriesInflight = null;
    });

  return countriesInflight;
}

async function resolveCountryId(countryCode: string, token: string) {
  const selectedCountry = getCountryOptionByCode(countryCode);
  const countries = await loadCountries(token);
  const match = countries.find((country) => matchesCountryName(selectedCountry, country.name));

  if (!match) {
    throw new Error(`Unable to resolve country ID for ${selectedCountry.name}.`);
  }

  return match.id;
}

export function invalidateAgentsCache() {
  agentsCache = null;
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
}

export function getCachedAgentDetails(id: string) {
  return agentDetailsCache.get(id) ?? null;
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
  }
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
      agentsCache = { data: mapped, token };
      for (const agent of agents) {
        const id = String(agent.id ?? "");
        if (!id) continue;
        rawAgentShipmentsCache.set(id, Array.isArray(agent.shipments) ? agent.shipments : []);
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
      agentDetailsCache.set(id, mapped);
      rawAgentShipmentsCache.set(id, Array.isArray(agent.shipments) ? agent.shipments : []);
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
  const country_id = await resolveCountryId(data.countryCode, token);

  const payload: CreateAgentPayload = {
    name: data.name.trim(),
    company: data.company.trim(),
    email: data.email.trim(),
    phone_number: data.phone_number.trim(),
    country_id,
    location: data.location.trim(),
  };

  const response = await fetch(getEndpoint(AGENT_PATH), {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await parseApiResponse<{ data?: AgentApiItem | null; message?: string }>(
    response,
    "Failed to create agent."
  );

  invalidateAgentsCache();
  invalidateAgentDetailsCache();

  const createdId = result.data?.id;
  if (createdId === undefined || createdId === null) {
    throw new Error("Agent created but no ID was returned.");
  }

  return String(createdId);
}

export async function toggleAgentStatus(id: string) {
  const token = getTokenOrThrow();
  const response = await fetch(getEndpoint(`${AGENT_PATH}/${id}/active`), {
    method: "PUT",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const payload = await parseApiResponse<{
    data?: { active?: boolean | null } | null;
    active?: boolean | null;
    message?: string;
  }>(response, "Failed to update agent status.");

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

export { COUNTRY_OPTIONS };
