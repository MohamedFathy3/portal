"use client";

import { useEffect, useState } from "react";
import { fetchAllShipments } from "@/lib/api/shipments";
import { getSessionToken, readSession, type Scope, type Session } from "@/lib/session";
import type { ShipmentApiItem, ShipmentApiLinks, ShipmentApiMeta, ShipmentUI, ShipmentUIStatus } from "@/types/shipment";

type UseShipmentsOptions = {
  scope: Scope;
};

function normalizeValue(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function buildRoute(shipment: ShipmentApiItem): string {
  const pol = [shipment.pol_city, shipment.pol_country].filter(Boolean).join(", ").trim();
  const pod = [shipment.pod_city, shipment.pod_country].filter(Boolean).join(", ").trim();
  return `${pol || "-"} \u2192 ${pod || "-"}`;
}

function mapStatus(status: unknown): ShipmentUIStatus {
  const normalized = normalizeValue(status);

  if (normalized === "draft") return "Pending";
  if (normalized === "in_transit" || normalized === "in transit") return "In Transit";
  if (normalized === "delivered") return "Delivered";
  if (normalized === "exception" || normalized === "exceptions") return "Exception";

  return "Pending";
}

function mapShipmentToUI(shipment: ShipmentApiItem): ShipmentUI {
  return {
    id: Number(shipment.id ?? 0),
    blNumber: shipment.bl_number || "-",
    route: buildRoute(shipment),
    carrier: shipment.shippingLine?.name || shipment.shipping_line?.name || "-",
    status: mapStatus(shipment.status),
    createdAt: shipment.created_at || shipment.createdAt || new Date(0).toISOString(),
  };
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

export function useShipments({ scope }: UseShipmentsOptions) {
  const [data, setData] = useState<ShipmentUI[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<ShipmentApiMeta | undefined>(undefined);
  const [links, setLinks] = useState<ShipmentApiLinks | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;

    const loadShipments = async () => {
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

      setLoading(true);
      setError(null);

      try {
        const response = await fetchAllShipments(token);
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

    loadShipments();

    const reload = () => {
      void loadShipments();
    };

    window.addEventListener("session-changed", reload);

    return () => {
      cancelled = true;
      window.removeEventListener("session-changed", reload);
    };
  }, [scope]);

  return { data, loading, error, meta, links };
}
