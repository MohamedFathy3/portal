import { apiClient } from "@/lib/api/client";

export type ShippingLine = {
  id: number;
  name: string;
};

type ShippingLineApiEnvelope<T> = {
  result?: string;
  data?: T;
  message?: string;
  status?: number;
};

function getShippingLineEndpoint(pathname: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  return baseUrl ? new URL(pathname, baseUrl).toString() : pathname;
}

function isShippingLine(value: unknown): value is ShippingLine {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    "name" in value &&
    typeof value.id === "number" &&
    typeof value.name === "string"
  );
}

function extractShippingLineList(payload: unknown): ShippingLine[] {
  if (Array.isArray(payload)) {
    return payload.filter(isShippingLine);
  }

  if (typeof payload !== "object" || payload === null || !("data" in payload)) {
    return [];
  }

  const data = payload.data;

  return Array.isArray(data) ? data.filter(isShippingLine) : [];
}

function extractShippingLine(payload: unknown): ShippingLine | null {
  if (isShippingLine(payload)) {
    return payload;
  }

  if (
    typeof payload === "object" &&
    payload !== null &&
    "data" in payload &&
    isShippingLine(payload.data)
  ) {
    return payload.data;
  }

  return null;
}

export async function getShippingLines(token: string): Promise<ShippingLine[]> {
  const payload = await apiClient<ShippingLineApiEnvelope<ShippingLine[]> | ShippingLine[]>(
    getShippingLineEndpoint("/api/shipping-line/index"),
    {
    method: "GET",
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    fallbackMessage: "Unable to load shipping lines right now.",
  });

  return extractShippingLineList(payload);
}

export async function createShippingLine(name: string, token: string): Promise<ShippingLine | null> {
  const payload = await apiClient<ShippingLineApiEnvelope<ShippingLine> | ShippingLine>(
    getShippingLineEndpoint("/api/shipping-line"),
    {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ name }),
    fallbackMessage: "Unable to create shipping line right now.",
  });

  return extractShippingLine(payload);
}
