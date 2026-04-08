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

async function parseApiResponse<T>(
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

  return payload as T;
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
  const response = await fetch(getShippingLineEndpoint("/api/shipping-line/index"), {
    method: "GET",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const payload = await parseApiResponse<ShippingLineApiEnvelope<ShippingLine[]> | ShippingLine[]>(
    response,
    "Failed to load shipping lines"
  );

  return extractShippingLineList(payload);
}

export async function createShippingLine(name: string, token: string): Promise<ShippingLine | null> {
  const response = await fetch(getShippingLineEndpoint("/api/shipping-line"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ name }),
  });

  const payload = await parseApiResponse<ShippingLineApiEnvelope<ShippingLine> | ShippingLine>(
    response,
    "Failed to create shipping line"
  );

  return extractShippingLine(payload);
}
