"use client";

import { useEffect, useMemo, useState } from "react";
import {
  fetchAgentById,
  invalidateAgentDetailsCache,
  updateAgentStatusInCache,
  type AgentDetailsUI,
} from "@/services/agentService";

export function useAgentDetails(id?: string) {
  const [agent, setAgent] = useState<AgentDetailsUI | null>(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    if (!id) {
      setAgent(null);
      setError(null);
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }

    const loadAgent = async (forceRefresh = false) => {
      setError(null);
      if (forceRefresh || reloadKey === 0) {
        setLoading(true);
      }

      try {
        const data = await fetchAgentById(id, forceRefresh);
        if (cancelled) return;
        setAgent(data);
      } catch (err) {
        if (cancelled) return;
        setAgent(null);
        setError(err instanceof Error ? err.message : "Failed to load agent details.");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadAgent();

    const reload = () => {
      void loadAgent();
    };

    window.addEventListener("session-changed", reload);

    return () => {
      cancelled = true;
      window.removeEventListener("session-changed", reload);
    };
  }, [id, reloadKey]);

  return useMemo(
    () => ({
      agent,
      loading,
      error,
      refetch: () => {
        if (!id) return;
        invalidateAgentDetailsCache(id);
        setReloadKey((value) => value + 1);
      },
      setAgent,
      updateStatus: (active: boolean) => {
        if (!id) return;
        setAgent((current) =>
          current
            ? {
                ...current,
                status: active ? "Active" : "Inactive",
              }
            : current
        );
        updateAgentStatusInCache(id, active);
      },
    }),
    [agent, error, id, loading]
  );
}
