/* eslint-disable @typescript-eslint/no-explicit-any */
import type {
  ContainerItem,
  Shipment,
  ShipmentApiContainer,
  ShipmentApiItem,
  ShipmentApiLinks,
  ShipmentApiMeta,
  ShipmentDetailsResponse,
  ShipmentIndexRequest,
  ShipmentIndexResponse,
  ShipmentStatus,
  ShipmentUI,
  ShipmentUIStatus,
  TrackingEvent,
  UpdateShipmentStatusPayload,
  ShipmentApiStatus, // Add this import
} from "@/types/shipment";
import { mapShipmentStatus, normalizeApiStatus } from "@/lib/statusMapper";
import { apiClient } from "@/lib/api/client";
import { registerAppStateReset } from "@/lib/appStateReset";

const DEFAULT_REQUEST: ShipmentIndexRequest = {
  filters: {},
  orderBy: "id",
  orderByDirection: "desc",
  perPage: 6,
  paginate: 1,
  deleted: false,
};

type TrackingLookupMode = "bl" | "container";

const shipmentLookupCache = new Map<string, ShipmentApiItem | null>();

export function invalidateShipmentLookupCache() {
  shipmentLookupCache.clear();
}

registerAppStateReset(() => {
  invalidateShipmentLookupCache();
});

function getShipmentsEndpoint(page?: number) {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  const pathname = "/api/shipment/index";

  if (!baseUrl) {
    return page ? `${pathname}?page=${page}` : pathname;
  }

  const url = new URL(pathname, baseUrl);
  if (page) {
    url.searchParams.set("page", String(page));
  }

  return url.toString();
}

function getShipmentDetailsEndpoint(id: string | number) {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  const pathname = `/api/shipment/${id}`;
  return baseUrl ? new URL(pathname, baseUrl).toString() : pathname;
}

function getChangeStatusEndpoint(id: string | number) {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  const pathname = `/api/shipments/${id}/change-status`;
  return baseUrl ? new URL(pathname, baseUrl).toString() : pathname;
}

function readPersonName(value: ShipmentApiItem["salesman"] | ShipmentApiItem["agent"]) {
  if (typeof value === "string") return value;
  return value?.name || "";
}

// Fix: Use a type guard to safely access properties
function isShipmentApiItem(item: ShipmentApiItem | Shipment): item is ShipmentApiItem {
  return 'pol_country' in item && 'pol_city' in item;
}

export function buildShipmentRoute(shipment: ShipmentApiItem | Shipment): string {
  let polCity: string | undefined;
  let polCountry: string | undefined;
  let podCity: string | undefined;
  let podCountry: string | undefined;

  if (isShipmentApiItem(shipment)) {
    // It's a ShipmentApiItem
    polCity = shipment.pol_city;
    polCountry = shipment.pol_country;
    podCity = shipment.pod_city;
    podCountry = shipment.pod_country;
  } else {
    // It's a Shipment
    polCity = shipment.polCity;
    polCountry = shipment.polCountry;
    podCity = shipment.podCity;
    podCountry = shipment.podCountry;
  }

  const pol = [polCity, polCountry].filter(Boolean).join(", ").trim();
  const pod = [podCity, podCountry].filter(Boolean).join(", ").trim();
  return `${pol || "-"} \u2192 ${pod || "-"}`;
}

export function mapShipmentStatusToUI(status: unknown): ShipmentUIStatus {
  return mapShipmentStatus(String(status ?? "")) as ShipmentUIStatus;
}

export function mapShipmentStatusToDetails(status: unknown): ShipmentStatus {
  return mapShipmentStatus(String(status ?? "")) as ShipmentStatus;
}

function mapContainer(container: ShipmentApiContainer, index: number): ContainerItem {
  return {
    id: container.id || `container-${index + 1}`,
    type: container.type || "",
  };
}

function mapTrackingEvents(shipment: ShipmentApiItem): TrackingEvent[] {
  const events = shipment.tracking_events || shipment.trackingEvents;

  if (Array.isArray(events) && events.length > 0) {
    return events.map((event, index) => ({
      id: String(event.id ?? `${shipment.id ?? "shipment"}-event-${index}`),
      status: mapShipmentStatusToDetails(event.status ?? shipment.status),
      location: event.location || shipment.location || "",
      description: event.last_event_description || event.description || shipment.last_event_description || "",
      eventDate: new Date(
        event.event_date || event.eventDate || shipment.event_date || shipment.created_at || new Date(0).toISOString()
      ).toISOString(),
      createdAt: event.created_at || event.createdAt || shipment.created_at || new Date(0).toISOString(),
    }));
  }

  if (shipment.last_event_description || shipment.location || shipment.event_date) {
    return [
      {
        id: `${shipment.id ?? "shipment"}-latest-event`,
        status: mapShipmentStatusToDetails(shipment.status),
        location: shipment.location || "",
        description: shipment.last_event_description || "",
        eventDate: new Date(
          shipment.event_date || shipment.created_at || new Date(0).toISOString()
        ).toISOString(),
        createdAt: shipment.created_at || new Date(0).toISOString(),
      },
    ];
  }

  return [];
}

export function mapShipmentToUI(shipment: ShipmentApiItem): ShipmentUI {
  return {
    id: Number(shipment.id ?? 0),
    blNumber: shipment.bl_number || "-",
    route: buildShipmentRoute(shipment),
    carrier: shipment.shippingLine?.name || shipment.shipping_line?.name || "-",
    status: mapShipmentStatusToUI(shipment.status),
    createdAt: shipment.created_at || shipment.createdAt || new Date(0).toISOString(),
    rawStatus: normalizeApiStatus(shipment.status),
  };
}

export function mapShipmentToDetails(shipment: ShipmentApiItem): Shipment {
  return {
    id: String(shipment.id ?? ""),
    blNumber: shipment.bl_number || "-",
    salesman: readPersonName(shipment.salesman) || shipment.salesman_name || shipment.salesmanName || "-",
    shipper: shipment.shipper || "-",
    consignee: shipment.consignee || "-",
    agent: readPersonName(shipment.agent) || "-",
    polCountry: shipment.pol_country || "",
    polCity: shipment.pol_city || "",
    podCountry: shipment.pod_country || "",
    podCity: shipment.pod_city || "",
    carrier: shipment.shippingLine?.name || shipment.shipping_line?.name || "-",
    containers: (shipment.container || shipment.containers || []).map(mapContainer),
    documents: Array.isArray(shipment.documents)
      ? shipment.documents
      : Array.isArray(shipment.files)
        ? shipment.files
        : [],
    status: mapShipmentStatusToDetails(shipment.status),
    rawStatus: normalizeApiStatus(shipment.status),
    createdAt: shipment.created_at || shipment.createdAt || new Date(0).toISOString(),
    createdByUserId: String(
      shipment.created_by_user_id ??
        shipment.createdByUserId ??
        shipment.created_by ??
        shipment.createdBy ??
        shipment.user_id ??
        shipment.userId ??
        ""
    ),
    trackingEvents: mapTrackingEvents(shipment),
  };
}

// Fix: Properly handle the ShipmentDetailsResponse type
function normalizeShipmentDetails(payload: ShipmentDetailsResponse): ShipmentApiItem | null {
  // Check if payload has a data property that contains the shipment
  if (payload && typeof payload === "object") {
    // If it has a data property and it's an object, use that
    if ("data" in payload && payload.data && typeof payload.data === "object") {
      // Check if it's a valid ShipmentApiItem
      const data = payload.data as any;
      if (data.id || data.bl_number || data.blNumber) {
        return data as ShipmentApiItem;
      }
    }
    
    // If the payload itself looks like a ShipmentApiItem
    if ("id" in payload || "bl_number" in payload || "blNumber" in payload) {
      return payload as unknown as ShipmentApiItem;
    }
  }

  return null;
}

export async function fetchShipmentsPage(
  token?: string | null,
  request: Partial<ShipmentIndexRequest> = {},
  page?: number
): Promise<ShipmentIndexResponse> {
  return apiClient<ShipmentIndexResponse>(getShipmentsEndpoint(page), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      ...DEFAULT_REQUEST,
      ...request,
    }),
    fallbackMessage: "Unable to load shipments right now.",
  });
}

function normalizeData(payload: ShipmentIndexResponse): ShipmentApiItem[] {
  return Array.isArray(payload.data) ? payload.data : [];
}

function normalizeMeta(payload: ShipmentIndexResponse): ShipmentApiMeta | undefined {
  return payload.meta && typeof payload.meta === "object" ? payload.meta : undefined;
}

function normalizeLinks(payload: ShipmentIndexResponse): ShipmentApiLinks | undefined {
  return payload.links && typeof payload.links === "object" ? payload.links : undefined;
}

export async function fetchAllShipments(
  token?: string | null,
  request: Partial<ShipmentIndexRequest> = {}
): Promise<ShipmentIndexResponse> {
  const firstPage = await fetchShipmentsPage(token, request, 1);
  const firstData = normalizeData(firstPage);
  const meta = normalizeMeta(firstPage);

  const lastPage =
    typeof meta?.last_page === "number" && meta.last_page > 1
      ? meta.last_page
      : typeof meta?.lastPage === "number" && meta.lastPage > 1
        ? meta.lastPage
        : 1;

  if (lastPage <= 1) {
    return {
      data: firstData,
      meta,
      links: normalizeLinks(firstPage),
    };
  }

  const pages = await Promise.all(
    Array.from({ length: lastPage - 1 }, (_, index) =>
      fetchShipmentsPage(token, request, index + 2)
    )
  );

  return {
    data: [firstData, ...pages.map((page) => normalizeData(page))].flat(),
    meta,
    links: normalizeLinks(firstPage),
  };
}

export async function getShipmentById(
  id: string | number,
  token?: string | null
): Promise<Shipment> {
  const payload = await apiClient<ShipmentDetailsResponse>(getShipmentDetailsEndpoint(id), {
    method: "GET",
    cache: "no-store",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    fallbackMessage: "Unable to load shipment details right now.",
  });
  const shipment = normalizeShipmentDetails(payload);

  if (!shipment) {
    throw new Error("Shipment details not found.");
  }

  return mapShipmentToDetails(shipment);
}

export async function updateShipmentStatus(
  id: string | number,
  payload: UpdateShipmentStatusPayload,
  token: string
) {
  const allowedStatuses: ShipmentApiStatus[] = [
    "draft",
    "in_transit",
    "on_the_way",
    "arrived",
    "delivered",
    "cancelled",
  ];

  // Use a type assertion for the status
  const status = normalizeApiStatus(payload.status) as ShipmentApiStatus;
  if (!allowedStatuses.includes(status)) {
    throw new Error("Failed to update shipment status");
  }

  const requestPayload: UpdateShipmentStatusPayload = {
    status,
    location: String(payload.location ?? "").trim(),
    last_event_description: String(payload.last_event_description ?? "").trim(),
    event_date: String(payload.event_date ?? "").trim(),
  };

  const endpoint = getChangeStatusEndpoint(id);

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(requestPayload),
  });

  const responseBody = await response.json().catch(() => null);

  if (!response.ok) {
    console.error("Shipment status update failed", {
      endpoint,
      status: response.status,
      payload: requestPayload,
      responseBody,
    });

    throw new Error("Failed to update shipment status");
  }

  return responseBody;
}

function normalizeLookup(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

function matchesTrackingLookup(
  shipment: ShipmentApiItem,
  query: string,
  mode: TrackingLookupMode
) {
  const normalizedQuery = normalizeLookup(query);
  if (!normalizedQuery) return false;

  if (mode === "bl") {
    return normalizeLookup(shipment.bl_number || "") === normalizedQuery;
  }

  return (shipment.container || shipment.containers || []).some(
    (container) => normalizeLookup(container.id || "") === normalizedQuery
  );
}

export async function findShipmentByTrackingQuery(
  query: string,
  mode: TrackingLookupMode,
  token?: string | null
) {
  const cacheKey = `${mode}:${normalizeLookup(query)}:${token ?? "public"}`;
  if (shipmentLookupCache.has(cacheKey)) {
    return shipmentLookupCache.get(cacheKey) ?? null;
  }

  const response = await fetchAllShipments(token, {
    perPage: 100,
    paginate: 1,
  });

  const matched =
    response.data.find((shipment) => matchesTrackingLookup(shipment, query, mode)) ?? null;

  shipmentLookupCache.set(cacheKey, matched);
  return matched;
}