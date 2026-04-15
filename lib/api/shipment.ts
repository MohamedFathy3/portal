import type { ShipmentApiItem } from "@/types/shipment";
import { apiClient } from "@/lib/api/client";

type ShipmentPayload = {
  bl_number: string;
  salesman: string;
  shipper: string;
  consignee: string;
  agent_id: number;
  shipping_line_id: number;
  pol_country: string;
  pol_city: string;
  pod_country: string;
  pod_city: string;
  container: Array<{ id: string; type: string }>;
  file: number;
  status: "draft";
};

type CreateShipmentResponse = {
  data?: ShipmentApiItem | null;
  id?: number | string;
  message?: string;
};

function normalizeCreatedShipment(payload: CreateShipmentResponse | null) {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  if (payload.data && typeof payload.data === "object") {
    return payload.data;
  }

  if (payload.id !== undefined && payload.id !== null) {
    return { id: payload.id } satisfies ShipmentApiItem;
  }

  return null;
}

export async function createShipment(data: ShipmentPayload, token: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  const endpoint = baseUrl ? new URL("/api/shipment", baseUrl).toString() : "/api/shipment";

  const payload = await apiClient<CreateShipmentResponse | null>(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
    fallbackMessage: "Unable to create shipment right now.",
  });

  return {
    payload: payload as CreateShipmentResponse | null,
    data: normalizeCreatedShipment(payload as CreateShipmentResponse | null),
  };
}
