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

export async function createShipment(data: ShipmentPayload, token: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  const endpoint = baseUrl ? new URL("/api/shipment", baseUrl).toString() : "/api/shipment";

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof payload === "object" &&
      payload !== null &&
      "message" in payload &&
      typeof payload.message === "string"
        ? payload.message
        : "Failed to create shipment";

    throw new Error(message);
  }

  return payload;
}
