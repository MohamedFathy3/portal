"use client";

import { useEffect, useMemo, useState } from "react";
import {
  fetchAgents,
  invalidateAgentsCache,
  type AgentUI,
} from "@/services/agentService";

export function useAgents() {
  const [agents, setAgents] = useState<AgentUI[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const loadAgents = async (forceRefresh = false) => {
      setError(null);
      if (forceRefresh || reloadKey === 0) {
        setLoading(true);
      }

      try {
        const data = await fetchAgents(forceRefresh);
        if (cancelled) return;
        setAgents(data);
      } catch (err) {
        if (cancelled) return;
        setAgents([]);
        setError(err instanceof Error ? err.message : "Failed to load agents.");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadAgents();

    const reload = () => {
      void loadAgents();
    };

    window.addEventListener("session-changed", reload);

    return () => {
      cancelled = true;
      window.removeEventListener("session-changed", reload);
    };
  }, [reloadKey]);

  return useMemo(
    () => ({
      agents,
      loading,
      error,
      refetch: () => {
        invalidateAgentsCache();
        setReloadKey((value) => value + 1);
      },
    }),
    [agents, error, loading]
  );
}
