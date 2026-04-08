"use client";

import { useState, useEffect } from "react";
import { getAgents, type Agent } from "@/lib/api/agent";

export function useAgents(token: string | null) {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;

    const loadAgents = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await getAgents(token);
        setAgents(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load agents");
      } finally {
        setIsLoading(false);
      }
    };

    loadAgents();
  }, [token]);

  return { agents, isLoading, error };
}