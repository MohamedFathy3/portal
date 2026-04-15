"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { getSessionToken } from "@/lib/session";

export function getAuthToken() {
  return getSessionToken();
}

export function useRequireAuth() {
  const router = useRouter();

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      router.replace("/");
    }
  }, [router]);

  return getAuthToken();
}
