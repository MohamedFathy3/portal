"use client";

import * as React from "react";
import { ApiClientError } from "@/lib/api/client";
import { fetchAdminDetails } from "@/lib/api/auth";
import {
  buildSession,
  clearSession,
  getSessionToken,
  readSession,
  syncSession,
} from "@/lib/session";

export default function AuthBootstrap() {
  React.useEffect(() => {
    let cancelled = false;

    const bootstrapAuth = async () => {
      const token = getSessionToken();
      const currentSession = readSession();

      if (!token) {
        if (currentSession) {
          clearSession();
        }
        return;
      }

      try {
        const user = await fetchAdminDetails(token);
        if (cancelled) return;

        syncSession(
          buildSession({
            userId: user.id,
            role: user.role,
            email: user.email,
            username: user.name,
            token,
            loginAt: currentSession?.loginAt,
          })
        );
      } catch (error) {
        if (cancelled) return;

        if (error instanceof ApiClientError && (error.status === 401 || error.status === 403)) {
          clearSession();
          return;
        }

        if (currentSession) {
          syncSession(
            buildSession({
              userId: currentSession.userId,
              role: currentSession.role,
              email: currentSession.email,
              username: currentSession.username,
              token,
              loginAt: currentSession.loginAt,
            })
          );
          return;
        }

        clearSession();
      }
    };

    void bootstrapAuth();

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
