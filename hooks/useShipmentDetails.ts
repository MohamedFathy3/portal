"use client";

import { useEffect, useState } from "react";
import {
  fetchShipmentById,
  getCachedShipmentById,
  invalidateShipmentCache,
  subscribeToShipmentCache,
} from "@/services/shipmentService";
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

      const cached = getCachedShipmentById(id);
      if (cached) {
        setData(cached);
        setLoading(false);
      } else {
        setLoading(true);
      }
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

    if (!id) {
      return () => {
        cancelled = true;
      };
    }

    const unsubscribe = subscribeToShipmentCache((changedId) => {
      if (cancelled || changedId !== id) return;
      setData(getCachedShipmentById(id));
    });

    return () => {
      cancelled = true;
      unsubscribe();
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
