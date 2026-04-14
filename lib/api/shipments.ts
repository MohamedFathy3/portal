import type {
  ContainerItem,
  Shipment,
  ShipmentApiContainer,
  ShipmentApiItem,
  ShipmentApiLinks,
  ShipmentApiMeta,
  ShipmentApiStatus,
  ShipmentDetailsResponse,
  ShipmentIndexRequest,
  ShipmentIndexResponse,
  ShipmentStatus,
  ShipmentUI,
  ShipmentUIStatus,
  TrackingEvent,
  UpdateShipmentStatusPayload,
} from "@/types/shipment";

const DEFAULT_REQUEST: ShipmentIndexRequest = {
  filters: {},
  orderBy: "id",
  orderByDirection: "desc",
  perPage: 6,
  paginate: 1,
  deleted: false,
};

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

async function parseApiResponse<T>(response: Response, fallbackMessage: string): Promise<T> {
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

  return payload as T;
}

function normalizeValue(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function normalizeApiStatus(status: unknown): ShipmentApiStatus {
  const normalized = normalizeValue(status);

  if (normalized === "in_transit" || normalized === "in transit") return "in_transit";
  if (normalized === "on_the_way" || normalized === "on the way") return "on_the_way";
  if (normalized === "arrived") return "arrived";
  if (normalized === "delivered") return "delivered";
  if (normalized === "cancelled" || normalized === "exception" || normalized === "exceptions") {
    return "cancelled";
  }

  return "draft";
}

function readPersonName(value: ShipmentApiItem["salesman"] | ShipmentApiItem["agent"]) {
  if (typeof value === "string") return value;
  return value?.name || "";
}

export function buildShipmentRoute(shipment: ShipmentApiItem | Shipment): string {
  const polCity = "pol_city" in shipment ? shipment.pol_city : shipment.polCity;
  const polCountry = "pol_country" in shipment ? shipment.pol_country : shipment.polCountry;
  const podCity = "pod_city" in shipment ? shipment.pod_city : shipment.podCity;
  const podCountry = "pod_country" in shipment ? shipment.pod_country : shipment.podCountry;

  const pol = [polCity, polCountry].filter(Boolean).join(", ").trim();
  const pod = [podCity, podCountry].filter(Boolean).join(", ").trim();
  return `${pol || "-"} \u2192 ${pod || "-"}`;
}

export function mapShipmentStatusToUI(status: unknown): ShipmentUIStatus {
  const normalized = normalizeApiStatus(status);

  if (normalized === "draft") return "Pending";
  if (normalized === "in_transit" || normalized === "on_the_way" || normalized === "arrived") {
    return "In Transit";
  }
  if (normalized === "delivered") return "Delivered";
  if (normalized === "cancelled") {
    return "Exception";
  }

  return "Pending";
}

export function mapShipmentStatusToDetails(status: unknown): ShipmentStatus {
  const normalized = normalizeApiStatus(status);

  if (normalized === "draft") return "Pending";
  if (normalized === "in_transit" || normalized === "on_the_way" || normalized === "arrived") {
    return "In Transit";
  }
  if (normalized === "delivered") return "Delivered";
  if (normalized === "cancelled") {
    return "Exceptions";
  }

  return "Pending";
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

function normalizeShipmentDetails(payload: ShipmentDetailsResponse): ShipmentApiItem | null {
  if (payload && typeof payload === "object" && "data" in payload) {
    return payload.data && typeof payload.data === "object" ? payload.data : null;
  }

  return payload && typeof payload === "object" ? payload : null;
}

export async function fetchShipmentsPage(
  token: string,
  request: Partial<ShipmentIndexRequest> = {},
  page?: number
): Promise<ShipmentIndexResponse> {
  const response = await fetch(getShipmentsEndpoint(page), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      ...DEFAULT_REQUEST,
      ...request,
    }),
  });

  return parseApiResponse<ShipmentIndexResponse>(response, "Failed to load shipments");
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
  token: string,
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

export async function getShipmentById(id: string | number, token: string): Promise<Shipment> {
  const response = await fetch(getShipmentDetailsEndpoint(id), {
    method: "GET",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const payload = await parseApiResponse<ShipmentDetailsResponse>(response, "Failed to load shipment details");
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
  const response = await fetch(getChangeStatusEndpoint(id), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  return parseApiResponse<unknown>(response, "Failed to update shipment status");
}
