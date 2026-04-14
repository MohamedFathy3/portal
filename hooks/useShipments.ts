"use client";

import { useEffect, useState } from "react";
import { fetchAllShipments, mapShipmentToUI } from "@/lib/api/shipments";
import { getSessionToken, readSession, type Scope, type Session } from "@/lib/session";
import type { ShipmentApiItem, ShipmentApiLinks, ShipmentApiMeta, ShipmentUI } from "@/types/shipment";

type UseShipmentsOptions = {
  scope: Scope;
};

type ShipmentsCache = {
  data: ShipmentApiItem[];
  meta?: ShipmentApiMeta;
  links?: ShipmentApiLinks;
  token: string;
  fetchedAt: number;
};

const SHIPMENTS_STALE_TIME = 5 * 60 * 1000;

let cachedShipments: ShipmentsCache | null = null;
let inflightRequest: Promise<ShipmentsCache> | null = null;

function normalizeValue(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function matchesSessionOwner(shipment: ShipmentApiItem, session: Session | null): boolean {
  if (!session) return false;

  const idCandidates = [
    shipment.created_by_user_id,
    shipment.createdByUserId,
    shipment.created_by,
    shipment.createdBy,
    shipment.user_id,
    shipment.userId,
    shipment.salesman_id,
    shipment.salesmanId,
    shipment.salesman?.id,
    shipment.user?.id,
    shipment.created_by_user?.id,
  ]
    .map(normalizeValue)
    .filter(Boolean);

  const textCandidates = [
    shipment.salesman_name,
    shipment.salesmanName,
    typeof shipment.salesman === "string" ? shipment.salesman : shipment.salesman?.name,
    shipment.created_by_name,
    shipment.createdByName,
    shipment.user?.name,
    shipment.user?.email,
    shipment.created_by_user?.name,
    shipment.created_by_user?.email,
  ]
    .map(normalizeValue)
    .filter(Boolean);

  const sessionIds = [session.userId].map(normalizeValue).filter(Boolean);
  const sessionTexts = [session.username, session.email, session.userId].map(normalizeValue).filter(Boolean);

  if (idCandidates.some((candidate) => sessionIds.includes(candidate))) {
    return true;
  }

  return textCandidates.some((candidate) => sessionTexts.includes(candidate));
}

function filterShipmentsByScope(shipments: ShipmentApiItem[], scope: Scope, session: Session | null) {
  if (scope === "all" || session?.role === "admin") {
    return shipments;
  }

  return shipments.filter((shipment) => matchesSessionOwner(shipment, session));
}

function isCacheFresh(token: string) {
  return (
    cachedShipments !== null &&
    cachedShipments.token === token &&
    Date.now() - cachedShipments.fetchedAt < SHIPMENTS_STALE_TIME
  );
}

async function loadShipmentsFromSource(token: string, forceRefresh = false): Promise<ShipmentsCache> {
  if (!forceRefresh && isCacheFresh(token) && cachedShipments) {
    return cachedShipments;
  }

  if (!forceRefresh && inflightRequest) {
    return inflightRequest;
  }

  inflightRequest = fetchAllShipments(token)
    .then((response) => {
      const nextCache: ShipmentsCache = {
        data: response.data,
        meta: response.meta,
        links: response.links,
        token,
        fetchedAt: Date.now(),
      };

      cachedShipments = nextCache;
      return nextCache;
    })
    .finally(() => {
      inflightRequest = null;
    });

  return inflightRequest;
}

export function invalidateShipmentsCache() {
  cachedShipments = null;
}

export function useShipments({ scope }: UseShipmentsOptions) {
  const [data, setData] = useState<ShipmentUI[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<ShipmentApiMeta | undefined>(undefined);
  const [links, setLinks] = useState<ShipmentApiLinks | undefined>(undefined);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const loadShipments = async (forceRefresh = false) => {
      const session = readSession();
      const token = getSessionToken();

      if (!token) {
        if (!cancelled) {
          setData([]);
          setMeta(undefined);
          setLinks(undefined);
          setError("Missing authorization token.");
          setLoading(false);
        }
        return;
      }

      const showLoading = forceRefresh || !isCacheFresh(token);
      if (showLoading) {
        setLoading(true);
      }
      setError(null);

      try {
        const response = await loadShipmentsFromSource(token, forceRefresh);
        if (cancelled) return;

        const visibleShipments = filterShipmentsByScope(response.data, scope, session);
        setData(visibleShipments.map(mapShipmentToUI));
        setMeta(response.meta);
        setLinks(response.links);
      } catch (err) {
        if (cancelled) return;

        setData([]);
        setMeta(undefined);
        setLinks(undefined);
        setError(err instanceof Error ? err.message : "Failed to load shipments.");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadShipments();

    const reload = () => {
      void loadShipments();
    };

    window.addEventListener("session-changed", reload);

    return () => {
      cancelled = true;
      window.removeEventListener("session-changed", reload);
    };
  }, [scope, reloadKey]);

  return {
    data,
    loading,
    error,
    meta,
    links,
    refetch: () => {
      invalidateShipmentsCache();
      setReloadKey((value) => value + 1);
    },
  };
}
