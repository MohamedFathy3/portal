"use client";

import { useEffect, useMemo } from "react";
import { fetchAllShipments, mapShipmentToDetails, mapShipmentToUI } from "@/lib/api/shipments";
import { registerAppStateReset } from "@/lib/appStateReset";
import { getSessionToken, readSession, type Scope, type Session } from "@/lib/session";
import { attachShipmentUser, filterShipmentsByUser } from "@/lib/shipmentVisibility";
import { saveShipments } from "@/lib/shipmentsStore";
import type {
  ShipmentApiItem,
  ShipmentApiLinks,
  ShipmentApiMeta,
  ShipmentUI,
} from "@/types/shipment";
import { createSharedResourceStore } from "@/hooks/sharedResourceStore";

type UseShipmentsOptions = {
  scope: Scope;
};

type ShipmentsState = {
  data: ShipmentApiItem[];
  meta?: ShipmentApiMeta;
  links?: ShipmentApiLinks;
  loading: boolean;
  error: string | null;
  initialized: boolean;
  token: string | null;
};

const store = createSharedResourceStore<ShipmentApiItem, ShipmentApiMeta, ShipmentApiLinks>({
  data: [],
  meta: undefined,
  links: undefined,
  loading: false,
  error: null,
  initialized: false,
});

let currentToken: string | null = null;
let inflight: Promise<void> | null = null;

function getState(): ShipmentsState {
  const state = store.getState();
  return {
    ...state,
    token: currentToken,
  };
}

function setShipmentsStore(
  updater: ShipmentsState | ((current: ShipmentsState) => ShipmentsState)
) {
  const nextState = typeof updater === "function" ? updater(getState()) : updater;
  currentToken = nextState.token;
  store.setState({
    data: nextState.data,
    meta: nextState.meta,
    links: nextState.links,
    loading: nextState.loading,
    error: nextState.error,
    initialized: nextState.initialized,
  });
  saveShipments(nextState.data.map(mapShipmentToDetails));
}

function filterShipmentsByScope(
  shipments: ShipmentApiItem[],
  scope: Scope,
  session: Session | null
) {
  if (scope === "all" && session?.role === "admin") {
    return shipments;
  }

  // If no session, return empty array
  if (!session) {
    return [];
  }

  return filterShipmentsByUser(shipments, session);
}

export function resetShipmentsStore() {
  inflight = null;
  setShipmentsStore({
    data: [],
    meta: undefined,
    links: undefined,
    loading: false,
    error: null,
    initialized: false,
    token: getSessionToken(),
  });
}

export async function ensureShipmentsLoaded(forceRefresh = false) {
  const token = getSessionToken();
  const state = getState();

  if (!token) {
    resetShipmentsStore();
    setShipmentsStore((current) => ({
      ...current,
      error: "Missing authorization token.",
      initialized: true,
    }));
    return;
  }

  if (!forceRefresh && state.initialized && state.token === token) {
    return;
  }

  if (!forceRefresh && inflight) {
    return inflight;
  }

  setShipmentsStore((current) => ({
    ...current,
    loading: true,
    error: null,
    token,
  }));

  inflight = fetchAllShipments(token)
    .then((response) => {
      if (getSessionToken() !== token) {
        return;
      }

      setShipmentsStore({
        data: response.data,
        meta: response.meta,
        links: response.links,
        loading: false,
        error: null,
        initialized: true,
        token,
      });
    })
    .catch((error: unknown) => {
      if (getSessionToken() !== token) {
        return;
      }

      setShipmentsStore({
        data: [],
        meta: undefined,
        links: undefined,
        loading: false,
        error: error instanceof Error ? error.message : "Failed to load shipments.",
        initialized: true,
        token,
      });
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

export function setShipments(
  updater: ShipmentApiItem[] | ((current: ShipmentApiItem[]) => ShipmentApiItem[])
) {
  setShipmentsStore((current) => ({
    ...current,
    data: typeof updater === "function" ? updater(current.data) : updater,
    initialized: true,
  }));
}

export function addShipmentItem(shipment: ShipmentApiItem) {
  const session = readSession();
  
  // Skip adding if no session exists
  if (!session) {
    console.warn("Cannot add shipment: No active session");
    return;
  }
  
  const nextShipment = attachShipmentUser(shipment, session);

  setShipmentsStore((current) => ({
    ...current,
    data: [
      nextShipment,
      ...current.data.filter(
        (item) => String(item.id ?? "") !== String(nextShipment.id ?? "")
      ),
    ],
    meta: current.meta
      ? {
          ...current.meta,
          total:
            (current.meta.total ?? current.data.length) +
            (current.data.some(
              (item) => String(item.id ?? "") === String(nextShipment.id ?? "")
            )
              ? 0
              : 1),
        }
      : current.meta,
    initialized: true,
  }));
}
export function updateShipmentItem(
  shipment: Partial<ShipmentApiItem> & { id: string | number }
) {
  setShipmentsStore((current) => ({
    ...current,
    data: current.data.map((item) =>
      String(item.id ?? "") === String(shipment.id) ? { ...item, ...shipment } : item
    ),
  }));
}

export function removeShipmentItem(id: string | number) {
  setShipmentsStore((current) => ({
    ...current,
    data: current.data.filter((item) => String(item.id ?? "") !== String(id)),
    meta: current.meta
      ? {
          ...current.meta,
          total: Math.max((current.meta.total ?? current.data.length) - 1, 0),
        }
      : current.meta,
  }));
}

export function invalidateShipmentsCache() {
  resetShipmentsStore();
}

registerAppStateReset(resetShipmentsStore);

export function useShipments({ scope }: UseShipmentsOptions) {
  const state = store.useStore();

  useEffect(() => {
    void ensureShipmentsLoaded();

    const handleSessionChange = () => {
      resetShipmentsStore();
      void ensureShipmentsLoaded(true);
    };

    window.addEventListener("session-changed", handleSessionChange);
    return () => {
      window.removeEventListener("session-changed", handleSessionChange);
    };
  }, []);

  const session = readSession();

  return useMemo(() => {
    const visibleShipments = filterShipmentsByScope(state.data, scope, session);
    const mappedData: ShipmentUI[] = visibleShipments.map(mapShipmentToUI);

    return {
      data: mappedData,
      shipments: mappedData,
      loading: state.loading,
      error: state.error,
      meta: state.meta,
      links: state.links,
      setState: setShipments,
      addItem: addShipmentItem,
      updateItem: updateShipmentItem,
      removeItem: removeShipmentItem,
      refetch: () => ensureShipmentsLoaded(true),
    };
  }, [scope, session, state]);
}