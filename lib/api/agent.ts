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
  const response = await fetch(`${API_BASE}/api/agent/index`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new Error("Failed to fetch agents");
  }

  const json = await response.json();
  return json.data;
}