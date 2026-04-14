import { getShipmentById, mapShipmentToDetails } from "@/lib/api/shipments";
import { getSessionToken } from "@/lib/session";
import type { Shipment, ShipmentApiItem } from "@/types/shipment";
import { getCachedAgentShipment } from "@/services/agentService";

const shipmentDetailsCache = new Map<string, Shipment>();
const shipmentDetailsInflight = new Map<string, Promise<Shipment>>();

function getTokenOrThrow() {
  const token = getSessionToken();
  if (!token) {
    throw new Error("Missing authorization token.");
  }
  return token;
}

export function primeShipmentCache(shipment: Shipment) {
  shipmentDetailsCache.set(String(shipment.id), shipment);
}

export function primeShipmentCacheFromApiItem(shipment: ShipmentApiItem) {
  const mapped = mapShipmentToDetails(shipment);
  primeShipmentCache(mapped);
  return mapped;
}

export function getCachedShipmentById(id: string) {
  return shipmentDetailsCache.get(id) ?? null;
}

export function invalidateShipmentCache(id?: string) {
  if (!id) {
    shipmentDetailsCache.clear();
    shipmentDetailsInflight.clear();
    return;
  }

  shipmentDetailsCache.delete(id);
  shipmentDetailsInflight.delete(id);
}

export async function fetchShipmentById(id: string, fromAgentId?: string, forceRefresh = false) {
  if (!id) {
    throw new Error("Shipment ID is required.");
  }

  if (!forceRefresh) {
    const cached = shipmentDetailsCache.get(id);
    if (cached) {
      return cached;
    }

    if (fromAgentId) {
      const cachedAgentShipment = getCachedAgentShipment(fromAgentId, id);
      if (cachedAgentShipment) {
        return primeShipmentCacheFromApiItem(cachedAgentShipment);
      }
    }

    const inflight = shipmentDetailsInflight.get(id);
    if (inflight) {
      return inflight;
    }
  }

  const token = getTokenOrThrow();
  const request = getShipmentById(id, token)
    .then((shipment) => {
      primeShipmentCache(shipment);
      return shipment;
    })
    .finally(() => {
      shipmentDetailsInflight.delete(id);
    });

  shipmentDetailsInflight.set(id, request);
  return request;
}
