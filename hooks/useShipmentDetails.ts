"use client";

import { useEffect, useState } from "react";
import { fetchShipmentById, invalidateShipmentCache } from "@/services/shipmentService";
import type { Shipment } from "@/types/shipment";

type UseShipmentDetailsOptions = {
  fromAgentId?: string;
};

export function useShipmentDetails(id?: string, options: UseShipmentDetailsOptions = {}) {
  const [data, setData] = useState<Shipment | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const loadShipment = async () => {
      if (!id) {
        setData(null);
        setError(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const shipment = await fetchShipmentById(id, options.fromAgentId);
        if (!cancelled) {
          setData(shipment);
        }
      } catch (err) {
        if (!cancelled) {
          setData(null);
          setError(err instanceof Error ? err.message : "Failed to load shipment details.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadShipment();

    return () => {
      cancelled = true;
    };
  }, [id, options.fromAgentId, reloadKey]);

  return {
    data,
    loading,
    error,
    refetch: () => {
      if (id) {
        invalidateShipmentCache(id);
      }
      setReloadKey((value) => value + 1);
    },
  };
}
