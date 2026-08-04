import type { Role } from "@/lib/session";
import { apiClient } from "@/lib/api/client";

type ApiRole = Role | "customer_service" | "customerservice" | "customerService";

type LoginResponse = {
  type: "admin";
  token: string;
  data: AuthUserResponse;
};

type AuthUserResponse = {
  id: number;
  role: ApiRole;
  name: string;
  email: string;
};

type AdminDetailsResponse =
  | {
      data?: AuthUserResponse;
      message?: string;
    }
  | AuthUserResponse;

function normalizeRole(role: ApiRole): Role {
  if (role === "admin" || role === "user") return role;
  return "customer_service";
}

function normalizeAuthUser(user: AuthUserResponse) {
  return {
    ...user,
    role: normalizeRole(user.role),
  };
}

export async function login(email: string, password: string): Promise<LoginResponse> {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim();

  if (!baseUrl || baseUrl.includes("api.example.com")) {
    throw new Error("NEXT_PUBLIC_API_URL is not set to the real backend URL");
  }

  const endpoint = baseUrl
    ? new URL("/api/admin/login", baseUrl).toString()
    : "/api/admin/login";

  const result = await apiClient<LoginResponse>(endpoint, {
    method: "POST",
    requireAuth: false,
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
    fallbackMessage: "Unable to sign in. Please check your credentials and try again.",
  });

  return {
    ...result,
    data: normalizeAuthUser(result.data),
  };
}

export async function fetchAdminDetails(token?: string) {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim();

  if (!baseUrl || baseUrl.includes("api.example.com")) {
    throw new Error("NEXT_PUBLIC_API_URL is not set to the real backend URL");
  }

  const endpoint = baseUrl
    ? new URL("/api/admin/details", baseUrl).toString()
    : "/api/admin/details";

  const result = await apiClient<AdminDetailsResponse>(endpoint, {
    method: "GET",
    headers: token
      ? {
          Authorization: `Bearer ${token}`,
        }
      : undefined,
    fallbackMessage: "Unable to load your account details right now.",
  });

  const payload =
    typeof result === "object" && result !== null && "data" in result && result.data
      ? result.data
      : result;

  if (!payload || typeof payload !== "object") {
    throw new Error("Unable to load your account details right now.");
  }

  return normalizeAuthUser(payload as AuthUserResponse);
}
