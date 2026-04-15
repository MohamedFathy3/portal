"use client";

import { useEffect, useMemo } from "react";
import { registerAppStateReset } from "@/lib/appStateReset";
import {
  fetchAgents,
  type AgentUI,
} from "@/services/agentService";
import { getSessionToken } from "@/lib/session";
import { createSharedResourceStore } from "@/hooks/sharedResourceStore";

type AgentsState = {
  data: AgentUI[];
  loading: boolean;
  error: string | null;
  initialized: boolean;
  token: string | null;
};

const store = createSharedResourceStore<AgentUI>({
  data: [],
  loading: false,
  error: null,
  initialized: false,
});

let currentToken: string | null = null;
let inflight: Promise<void> | null = null;

function getState(): AgentsState {
  const state = store.getState();
  return {
    ...state,
    token: currentToken,
  };
}

function setAgentsStore(
  updater: AgentsState | ((current: AgentsState) => AgentsState)
) {
  const nextState = typeof updater === "function" ? updater(getState()) : updater;
  currentToken = nextState.token;
  store.setState({
    data: nextState.data,
    loading: nextState.loading,
    error: nextState.error,
    initialized: nextState.initialized,
  });
}

export function resetAgentsStore() {
  inflight = null;
  setAgentsStore({
    data: [],
    loading: false,
    error: null,
    initialized: false,
    token: getSessionToken(),
  });
}

export async function ensureAgentsLoaded(forceRefresh = false) {
  const token = getSessionToken();
  const state = getState();

  if (!token) {
    resetAgentsStore();
    setAgentsStore((current) => ({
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

  setAgentsStore((current) => ({
    ...current,
    loading: true,
    error: null,
    token,
  }));

  inflight = fetchAgents(forceRefresh)
    .then((data) => {
      if (getSessionToken() !== token) {
        return;
      }

      setAgentsStore({
        data,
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

      setAgentsStore({
        data: [],
        loading: false,
        error: error instanceof Error ? error.message : "Failed to load agents.",
        initialized: true,
        token,
      });
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

export function setAgents(
  updater: AgentUI[] | ((current: AgentUI[]) => AgentUI[])
) {
  setAgentsStore((current) => ({
    ...current,
    data: typeof updater === "function" ? updater(current.data) : updater,
    initialized: true,
  }));
}

export function addAgentItem(agent: AgentUI) {
  setAgentsStore((current) => ({
    ...current,
    data: [agent, ...current.data.filter((item) => item.id !== agent.id)],
    initialized: true,
  }));
}

export function updateAgentItem(agent: Partial<AgentUI> & { id: string }) {
  setAgentsStore((current) => ({
    ...current,
    data: current.data.map((item) => (item.id === agent.id ? { ...item, ...agent } : item)),
  }));
}

export function removeAgentItem(id: string) {
  setAgentsStore((current) => ({
    ...current,
    data: current.data.filter((item) => item.id !== id),
  }));
}

export function adjustAgentActiveShipmentsByName(name: string | undefined, delta: number) {
  const normalizedName = name?.trim().toLowerCase();
  if (!normalizedName || delta === 0) return;

  setAgentsStore((current) => ({
    ...current,
    data: current.data.map((item) =>
      item.name.trim().toLowerCase() === normalizedName
        ? {
            ...item,
            activeShipments: Math.max(item.activeShipments + delta, 0),
          }
        : item
    ),
  }));
}

registerAppStateReset(resetAgentsStore);

export function useAgents() {
  const state = store.useStore();

  useEffect(() => {
    void ensureAgentsLoaded();

    const handleSessionChange = () => {
      resetAgentsStore();
      void ensureAgentsLoaded(true);
    };

    window.addEventListener("session-changed", handleSessionChange);
    return () => {
      window.removeEventListener("session-changed", handleSessionChange);
    };
  }, []);

  return useMemo(
    () => ({
      data: state.data,
      agents: state.data,
      loading: state.loading,
      isLoading: state.loading,
      error: state.error,
      setState: setAgents,
      addItem: addAgentItem,
      updateItem: updateAgentItem,
      removeItem: removeAgentItem,
      refetch: () => ensureAgentsLoaded(true),
    }),
    [state]
  );
}
