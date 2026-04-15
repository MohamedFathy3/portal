import { apiClient } from "@/lib/api/client";

type CountryResponse = {
  id: number;
  name: string;
};

export async function getCountries(token: string): Promise<CountryResponse[]> {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  const endpoint = baseUrl ? new URL("/api/country", baseUrl).toString() : "/api/country";

  const payload = await apiClient<unknown>(endpoint, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    fallbackMessage: "Unable to load countries right now.",
  });

  return Array.isArray(payload) ? (payload as CountryResponse[]) : [];
}
