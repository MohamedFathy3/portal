"use client";

import { useState, useEffect } from "react";
import { getShippingLines, type ShippingLine } from "@/lib/api/shippingLine";

function sortShippingLines(lines: ShippingLine[]) {
  return [...lines].sort((a, b) => a.name.localeCompare(b.name));
}

export function useShippingLines(token: string | null) {
  const [shippingLines, setShippingLines] = useState<ShippingLine[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadLines = async () => {
    if (!token) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getShippingLines(token);
      setShippingLines(sortShippingLines(data));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load shipping lines");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadLines();
  }, [token]);

  const addLine = (newLine: ShippingLine) => {
    setShippingLines((prev) => sortShippingLines([...prev, newLine]));
  };

  return { shippingLines, isLoading, error, reload: loadLines, addLine };
}