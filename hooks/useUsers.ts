"use client";

import { useEffect, useMemo, useState } from "react";
import {
  fetchUsersIndex,
  invalidateUsersCache,
  type UserUI,
  type UsersLinks,
  type UsersMeta,
} from "@/lib/api/users";

export function useUsers() {
  const [users, setUsers] = useState<UserUI[]>([]);
  const [meta, setMeta] = useState<UsersMeta | undefined>(undefined);
  const [links, setLinks] = useState<UsersLinks | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const loadUsers = async () => {
      setError(null);
      if (reloadKey === 0) {
        setLoading(true);
      }

      try {
        const response = await fetchUsersIndex();
        if (cancelled) return;
        setUsers(response.data);
        setMeta(response.meta);
        setLinks(response.links);
      } catch (err) {
        if (cancelled) return;
        setUsers([]);
        setMeta(undefined);
        setLinks(undefined);
        setError(err instanceof Error ? err.message : "Failed to load users.");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadUsers();

    const reload = () => {
      void loadUsers();
    };

    window.addEventListener("session-changed", reload);

    return () => {
      cancelled = true;
      window.removeEventListener("session-changed", reload);
    };
  }, [reloadKey]);

  return useMemo(
    () => ({
      users,
      meta,
      links,
      loading,
      error,
      refetch: () => {
        invalidateUsersCache();
        setReloadKey((value) => value + 1);
      },
    }),
    [users, meta, links, loading, error]
  );
}
