import { registerAppStateReset } from "@/lib/appStateReset";
import { getShipmentById, mapShipmentToDetails } from "@/lib/api/shipments";
import { getSessionToken } from "@/lib/session";
import type { Shipment, ShipmentApiItem } from "@/types/shipment";
import { getCachedAgentShipment } from "@/services/agentService";

const shipmentDetailsCache = new Map<string, Shipment>();
const shipmentDetailsInflight = new Map<string, Promise<Shipment>>();
const shipmentCacheListeners = new Set<(id: string) => void>();

function getTokenOrThrow() {
  const token = getSessionToken();
  if (!token) {
    throw new Error("Missing authorization token.");
  }
  return token;
}

function emitShipmentCacheChange(id: string) {
  for (const listener of shipmentCacheListeners) {
    listener(id);
  }
}

export function primeShipmentCache(shipment: Shipment) {
  const id = String(shipment.id);
  shipmentDetailsCache.set(id, shipment);
  emitShipmentCacheChange(id);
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
  emitShipmentCacheChange(id);
}

export function updateShipmentCache(
  id: string,
  updater: Shipment | ((current: Shipment | null) => Shipment | null)
) {
  const current = shipmentDetailsCache.get(id) ?? null;
  const next = typeof updater === "function" ? updater(current) : updater;

  if (!next) {
    shipmentDetailsCache.delete(id);
    emitShipmentCacheChange(id);
    return;
  }

  shipmentDetailsCache.set(id, next);
  emitShipmentCacheChange(id);
}

export function subscribeToShipmentCache(listener: (id: string) => void) {
  shipmentCacheListeners.add(listener);
  return () => {
    shipmentCacheListeners.delete(listener);
  };
}

registerAppStateReset(() => {
  invalidateShipmentCache();
});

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
      if (getSessionToken() !== token) {
        return shipment;
      }

      primeShipmentCache(shipment);
      return shipment;
    })
    .finally(() => {
      shipmentDetailsInflight.delete(id);
    });

  shipmentDetailsInflight.set(id, request);
  return request;
}
