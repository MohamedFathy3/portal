import { apiClient } from "@/lib/api/client";

export type CountryApiItem = {
  id: number;
  name: string;
  key?: string | number | null;
  code?: string | null;
  dial?: string | number | null;
  dial_code?: string | number | null;
  phone_code?: string | number | null;
};

type CountryEnvelope<T> = {
  data?: T;
  message?: string;
  status?: number;
  links?: {
    next?: string | null;
  } | null;
};

const FALLBACK_COUNTRY_IDS: number[] = [];

function getEndpoint(pathname: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  return baseUrl ? new URL(pathname, baseUrl).toString() : pathname;
}

function resolveEndpoint(value?: string | null) {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  return getEndpoint(value);
}

function normalizeCountry(value: unknown): CountryApiItem | null {
  if (typeof value !== "object" || value === null) return null;

  const id = "id" in value ? Number(value.id) : NaN;
  const name = "name" in value && typeof value.name === "string" ? value.name.trim() : "";

  if (!Number.isFinite(id) || !name) {
    return null;
  }

  return {
    id,
    name,
    key:
      "key" in value && (typeof value.key === "string" || typeof value.key === "number")
        ? value.key
        : null,
    code: "code" in value && typeof value.code === "string" ? value.code : null,
    dial:
      "dial" in value && (typeof value.dial === "string" || typeof value.dial === "number")
        ? value.dial
        : null,
    dial_code:
      "dial_code" in value &&
      (typeof value.dial_code === "string" || typeof value.dial_code === "number")
        ? value.dial_code
        : null,
    phone_code:
      "phone_code" in value &&
      (typeof value.phone_code === "string" || typeof value.phone_code === "number")
        ? value.phone_code
        : null,
  };
}

function extractCountry(payload: unknown) {
  if (typeof payload === "object" && payload !== null && "data" in payload) {
    return normalizeCountry(payload.data);
  }

  return normalizeCountry(payload);
}

function extractCountries(payload: unknown) {
  const data =
    typeof payload === "object" && payload !== null && "data" in payload
      ? payload.data
      : payload;

  if (!Array.isArray(data)) {
    return [];
  }

  return data
    .map(normalizeCountry)
    .filter((country): country is CountryApiItem => Boolean(country));
}

export async function fetchCountryById(id: number) {
  const payload = await apiClient<CountryEnvelope<CountryApiItem> | CountryApiItem>(
    getEndpoint(`/api/country/${id}`),
    {
      method: "GET",
      fallbackMessage: "Unable to load countries right now.",
    }
  );

  return extractCountry(payload);
}

function mergeCountries(countries: CountryApiItem[]) {
  const unique = new Map<number, CountryApiItem>();

  for (const country of countries) {
    unique.set(country.id, country);
  }

  return Array.from(unique.values()).sort((left, right) => left.name.localeCompare(right.name));
}

export async function fetchCountriesPage(page = 1, url?: string | null) {
  try {
    const payload = await apiClient<CountryEnvelope<CountryApiItem[]> | CountryApiItem[]>(
      resolveEndpoint(url) ?? getEndpoint(`/api/country/index?page=${page}`),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
        fallbackMessage: "Unable to load countries right now.",
      }
    );

    const countries = extractCountries(payload);
    const next =
      typeof payload === "object" && payload !== null && "links" in payload
        ? resolveEndpoint(payload.links?.next)
        : null;

    return {
      countries: mergeCountries(countries),
      next,
    };
  } catch (error) {
    if (FALLBACK_COUNTRY_IDS.length === 0) {
      throw error;
    }
  }

  const fallbackCountries = await Promise.all(
    FALLBACK_COUNTRY_IDS.map((id) => fetchCountryById(id))
  );

  return {
    countries: mergeCountries(
      fallbackCountries.filter((country): country is CountryApiItem => Boolean(country))
    ),
    next: null,
  };
}
