import type { Role } from "@/lib/session";

type ApiRole = Role | "customer_service" | "customerservice" | "CustomerService";

type LoginResponse = {
  type: "admin";
  token: string;
  data: {
    id: number;
    role: ApiRole;
    name: string;
    email: string;
  };
};

function normalizeRole(role: ApiRole): Role {
  if (role === "admin" || role === "user") return role;
  return "customerService";
}

export async function login(email: string, password: string): Promise<LoginResponse> {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim();

  if (!baseUrl || baseUrl.includes("api.example.com")) {
    throw new Error("NEXT_PUBLIC_API_URL is not set to the real backend URL");
  }

  const endpoint = baseUrl
    ? new URL("/api/admin/login", baseUrl).toString()
    : "/api/admin/login";

  let response: Response;

  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new Error(`Unable to reach login API at ${endpoint}`);
  }

  let payload: unknown = null;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message =
      typeof payload === "object" &&
      payload !== null &&
      "message" in payload &&
      typeof payload.message === "string"
        ? payload.message
        : "Invalid credentials";

    throw new Error(message);
  }

  const result = payload as LoginResponse;

  return {
    ...result,
    data: {
      ...result.data,
      role: normalizeRole(result.data.role),
    },
  };
}
