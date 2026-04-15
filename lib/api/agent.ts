import { apiClient } from "@/lib/api/client";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

export type Agent = {
  id: number;
  name: string;
  email: string;
  company: string;
  location: string;
  phone_number: string;
  active: boolean;
};

export async function getAgents(token: string): Promise<Agent[]> {
  const json = await apiClient<{ data?: Agent[] }>(`${API_BASE}/api/agent/index`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    fallbackMessage: "Unable to load agents right now.",
  });

  return Array.isArray(json.data) ? json.data : [];
}
