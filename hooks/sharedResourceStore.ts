"use client";

import { useSyncExternalStore } from "react";

type Listener = () => void;

export type SharedResourceState<TData, TMeta = undefined, TLinks = undefined> = {
  data: TData[];
  meta?: TMeta;
  links?: TLinks;
  loading: boolean;
  error: string | null;
  initialized: boolean;
};

export function createSharedResourceStore<TData, TMeta = undefined, TLinks = undefined>(
  initialState: SharedResourceState<TData, TMeta, TLinks>
) {
  let state = initialState;
  const listeners = new Set<Listener>();

  const getState = () => state;

  const setState = (
    updater:
      | SharedResourceState<TData, TMeta, TLinks>
      | ((
          current: SharedResourceState<TData, TMeta, TLinks>
        ) => SharedResourceState<TData, TMeta, TLinks>)
  ) => {
    state = typeof updater === "function" ? updater(state) : updater;
    for (const listener of listeners) {
      listener();
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("data-changed"));
    }
  };

  const subscribe = (listener: Listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const useStore = () => useSyncExternalStore(subscribe, getState, getState);

  return {
    getState,
    setState,
    subscribe,
    useStore,
  };
}
