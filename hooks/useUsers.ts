"use client";

import { useEffect, useMemo } from "react";
import { registerAppStateReset } from "@/lib/appStateReset";
import {
  fetchUsersIndex,
  type UserUI,
  type UsersLinks,
  type UsersMeta,
} from "@/lib/api/users";
import { getSessionToken } from "@/lib/session";
import { createSharedResourceStore } from "@/hooks/sharedResourceStore";

type UsersState = {
  data: UserUI[];
  meta?: UsersMeta;
  links?: UsersLinks;
  loading: boolean;
  error: string | null;
  initialized: boolean;
  token: string | null;
};

const store = createSharedResourceStore<UserUI, UsersMeta, UsersLinks>({
  data: [],
  meta: undefined,
  links: undefined,
  loading: false,
  error: null,
  initialized: false,
});

let currentToken: string | null = null;
let inflight: Promise<void> | null = null;

function getState(): UsersState {
  const state = store.getState();
  return {
    ...state,
    token: currentToken,
  };
}

function setUsersStore(
  updater: UsersState | ((current: UsersState) => UsersState)
) {
  const nextState = typeof updater === "function" ? updater(getState()) : updater;
  currentToken = nextState.token;
  store.setState({
    data: nextState.data,
    meta: nextState.meta,
    links: nextState.links,
    loading: nextState.loading,
    error: nextState.error,
    initialized: nextState.initialized,
  });
}

export function resetUsersStore() {
  inflight = null;
  setUsersStore({
    data: [],
    meta: undefined,
    links: undefined,
    loading: false,
    error: null,
    initialized: false,
    token: getSessionToken(),
  });
}

export async function ensureUsersLoaded(forceRefresh = false) {
  const token = getSessionToken();
  const state = getState();

  if (!token) {
    resetUsersStore();
    setUsersStore((current) => ({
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

  setUsersStore((current) => ({
    ...current,
    loading: true,
    error: null,
    token,
  }));

  inflight = fetchUsersIndex(forceRefresh)
    .then((response) => {
      if (getSessionToken() !== token) {
        return;
      }

      setUsersStore({
        data: response.data,
        meta: response.meta,
        links: response.links,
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

      setUsersStore({
        data: [],
        meta: undefined,
        links: undefined,
        loading: false,
        error: error instanceof Error ? error.message : "Failed to load users.",
        initialized: true,
        token,
      });
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

export function setUsers(
  updater: UserUI[] | ((current: UserUI[]) => UserUI[])
) {
  setUsersStore((current) => ({
    ...current,
    data: typeof updater === "function" ? updater(current.data) : updater,
    initialized: true,
  }));
}

export function addUserItem(user: UserUI) {
  setUsersStore((current) => ({
    ...current,
    data: [user, ...current.data.filter((item) => item.id !== user.id)],
    meta: current.meta
      ? {
          ...current.meta,
          total: (current.meta.total ?? current.data.length) + (current.data.some((item) => item.id === user.id) ? 0 : 1),
        }
      : current.meta,
    initialized: true,
  }));
}

export function updateUserItem(user: Partial<UserUI> & { id: number }) {
  setUsersStore((current) => ({
    ...current,
    data: current.data.map((item) => (item.id === user.id ? { ...item, ...user } : item)),
  }));
}

export function removeUserItem(id: number) {
  setUsersStore((current) => ({
    ...current,
    data: current.data.filter((item) => item.id !== id),
    meta: current.meta
      ? {
          ...current.meta,
          total: Math.max((current.meta.total ?? current.data.length) - 1, 0),
        }
      : current.meta,
  }));
}

registerAppStateReset(resetUsersStore);

export function useUsers() {
  const state = store.useStore();

  useEffect(() => {
    void ensureUsersLoaded();

    const handleSessionChange = () => {
      resetUsersStore();
      void ensureUsersLoaded(true);
    };

    window.addEventListener("session-changed", handleSessionChange);
    return () => {
      window.removeEventListener("session-changed", handleSessionChange);
    };
  }, []);

  return useMemo(
    () => ({
      data: state.data,
      users: state.data,
      meta: state.meta,
      links: state.links,
      loading: state.loading,
      error: state.error,
      setState: setUsers,
      addItem: addUserItem,
      updateItem: updateUserItem,
      removeItem: removeUserItem,
      refetch: () => ensureUsersLoaded(true),
    }),
    [state]
  );
}
