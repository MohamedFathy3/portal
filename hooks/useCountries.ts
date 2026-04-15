"use client";

import { useEffect, useState } from "react";
import { fetchCountriesPage, type CountryApiItem } from "@/lib/api/countries";

function mergeCountries(current: CountryApiItem[], incoming: CountryApiItem[]) {
  const merged = new Map<number, CountryApiItem>();

  for (const country of current) {
    merged.set(country.id, country);
  }

  for (const country of incoming) {
    merged.set(country.id, country);
  }

  return Array.from(merged.values()).sort((left, right) => left.name.localeCompare(right.name));
}

export function useCountries() {
  const [countries, setCountries] = useState<CountryApiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextPageUrl, setNextPageUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadCountries = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetchCountriesPage(1);
        if (!cancelled) {
          setCountries(response.countries);
          setNextPageUrl(response.next);
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setCountries([]);
          setError("Unable to load countries right now.");
          setNextPageUrl(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadCountries();

    return () => {
      cancelled = true;
    };
  }, []);

  const loadMore = async () => {
    if (!nextPageUrl || loadingMore) return;

    setLoadingMore(true);

    try {
      const response = await fetchCountriesPage(undefined, nextPageUrl);
      setCountries((current) => mergeCountries(current, response.countries));
      setNextPageUrl(response.next);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingMore(false);
    }
  };

  return {
    countries,
    loading,
    loadingMore,
    hasMore: Boolean(nextPageUrl),
    error,
    loadMore,
  };
}
