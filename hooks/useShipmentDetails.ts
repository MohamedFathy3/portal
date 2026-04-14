"use client";

import { useEffect, useState } from "react";
import { getShipmentById } from "@/lib/api/shipments";
import { getSessionToken } from "@/lib/session";
import type { Shipment } from "@/types/shipment";

export function useShipmentDetails(id?: string) {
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

      const token = getSessionToken();
      if (!token) {
        setData(null);
        setError("Missing authorization token.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const shipment = await getShipmentById(id, token);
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
  }, [id, reloadKey]);

  return {
    data,
    loading,
    error,
    refetch: () => setReloadKey((value) => value + 1),
  };
}
