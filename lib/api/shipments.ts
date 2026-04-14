import type { ShipmentApiItem, ShipmentApiLinks, ShipmentApiMeta, ShipmentIndexRequest, ShipmentIndexResponse } from "@/types/shipment";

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
