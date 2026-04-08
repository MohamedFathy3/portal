type CountryResponse = {
  id: number;
  name: string;
};

export async function getCountries(token: string): Promise<CountryResponse[]> {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  const endpoint = baseUrl ? new URL("/api/country", baseUrl).toString() : "/api/country";

  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof payload === "object" &&
      payload !== null &&
      "message" in payload &&
      typeof payload.message === "string"
        ? payload.message
        : "Failed to load countries";

    throw new Error(message);
  }

  return Array.isArray(payload) ? (payload as CountryResponse[]) : [];
}
