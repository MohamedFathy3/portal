"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function getAuthToken() {
  if (typeof window !== "undefined") {
    return window.localStorage.getItem("auth_token");
  }
  return null;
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