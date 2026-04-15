"use client";

import { useEffect, useMemo, useState } from "react";
import {
  fetchAgentById,
  getCachedAgentDetails,
  invalidateAgentDetailsCache,
  subscribeToAgentDetailsCache,
  updateAgentStatusInCache,
  type AgentDetailsUI,
} from "@/services/agentService";
import { updateAgentItem } from "@/hooks/useAgents";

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
      const cached = id ? getCachedAgentDetails(id) : null;
      if (cached && !forceRefresh) {
        setAgent(cached);
        setLoading(false);
      } else if (forceRefresh || reloadKey === 0) {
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

    const unsubscribe = subscribeToAgentDetailsCache((changedId) => {
      if (cancelled || !id || changedId !== id) return;
      setAgent(getCachedAgentDetails(id));
    });

    window.addEventListener("session-changed", reload);

    return () => {
      cancelled = true;
      unsubscribe();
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
        updateAgentItem({
          id,
          status: active ? "Active" : "Inactive",
        });
      },
    }),
    [agent, error, id, loading]
  );
}
