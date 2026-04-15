"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { getSessionToken, readSession, type Role } from "@/lib/session";

export default function RequireRole({
  allow,
  children,
}: {
  allow: Role[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [isReady, setIsReady] = React.useState(false);

  React.useEffect(() => {
    const syncAccess = () => {
      const session = readSession();
      const token = getSessionToken();

      if (!session) {
        if (!token) {
          router.replace("/");
          return;
        }

        return;
      }

      if (!allow.includes(session.role)) {
        router.replace(session.role === "admin" ? "/admin" : "/customerService");
        return;
      }

      setIsReady(true);
    };

    syncAccess();

    window.addEventListener("session-changed", syncAccess);
    return () => {
      window.removeEventListener("session-changed", syncAccess);
    };
  }, [router, allow]);

  if (!isReady) {
    return null;
  }

  return <>{children}</>;
}
