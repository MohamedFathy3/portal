import { getSessionToken } from "@/lib/session";

type UserApiItem = {
  id?: number | string;
  name?: string | null;
  username?: string | null;
  email?: string | null;
  role?: string | null;
  created_at?: string | null;
  createdAt?: string | null;
};

type UsersIndexResponse = {
  data?: UserApiItem[] | null;
  meta?: UsersMeta | null;
  links?: UsersLinks | null;
  message?: string;
};

type CreateUserPayload = {
  name: string;
  email: string;
  password: string;
  role: "user" | "customer_service" | "admin";
};

type CreateUserResponse = {
  data?: UserApiItem | null;
  message?: string;
};

export type UserUI = {
  id: number;
  name: string;
  email: string;
  role: string;
  createdAt: string;
};

export type UsersMeta = {
  current_page?: number;
  currentPage?: number;
  last_page?: number;
  lastPage?: number;
  per_page?: number;
  perPage?: number;
  total?: number;
};

export type UsersLinks = {
  first?: string | null;
  last?: string | null;
  prev?: string | null;
  next?: string | null;
};

type UsersCache = {
  data: UserUI[];
  meta?: UsersMeta;
  links?: UsersLinks;
  token: string;
};

const API_BASE = process.env.NEXT_PUBLIC_API_URL?.trim();
const USERS_INDEX_PATH = "/api/users/index";
const USERS_PATH = "/api/users";

export const roleMap = {
  user: "User",
  customer_service: "Customer Service",
  admin: "Admin",
} as const;

let usersCache: UsersCache | null = null;
let usersInflight: Promise<UsersCache> | null = null;

function getEndpoint(pathname: string) {
  return API_BASE ? new URL(pathname, API_BASE).toString() : pathname;
}

function getTokenOrThrow() {
  const token = getSessionToken();
  if (!token) {
    throw new Error("Missing authorization token.");
  }
  return token;
}

async function parseApiResponse<T extends { message?: string }>(
  response: Response,
  fallbackMessage: string
) {
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof payload === "object" &&
      payload !== null &&
      "message" in payload &&
      typeof payload.message === "string"
        ? payload.message
        : fallbackMessage;

    throw new Error(message);
  }

  return (payload ?? {}) as T;
}

export function mapUserRole(role: string) {
  return roleMap[role as keyof typeof roleMap] ?? role;
}

function mapUserToUI(user: UserApiItem): UserUI {
  const rawRole = user.role?.trim() || "user";

  return {
    id: Number(user.id ?? 0),
    name: user.name?.trim() || user.username?.trim() || "-",
    email: user.email?.trim() || "-",
    role: rawRole,
    createdAt: user.created_at || user.createdAt || new Date(0).toISOString(),
  };
}

export function invalidateUsersCache() {
  usersCache = null;
}

function updateUsersCacheWithCreatedUser(user: UserUI) {
  if (!usersCache) return;

  usersCache = {
    ...usersCache,
    data: [user, ...usersCache.data],
    meta: usersCache.meta
      ? {
          ...usersCache.meta,
          total: (usersCache.meta.total ?? usersCache.data.length) + 1,
        }
      : usersCache.meta,
  };
}

export async function fetchUsersIndex(forceRefresh = false) {
  const token = getTokenOrThrow();

  if (!forceRefresh && usersCache?.token === token) {
    return usersCache;
  }

  if (!forceRefresh && usersInflight) {
    return usersInflight;
  }

  usersInflight = fetch(getEndpoint(USERS_INDEX_PATH), {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({}),
  })
    .then((response) => parseApiResponse<UsersIndexResponse>(response, "Failed to load users."))
    .then((payload) => {
      const nextCache: UsersCache = {
        data: Array.isArray(payload.data) ? payload.data.map(mapUserToUI) : [],
        meta: payload.meta ?? undefined,
        links: payload.links ?? undefined,
        token,
      };

      usersCache = nextCache;
      return nextCache;
    })
    .finally(() => {
      usersInflight = null;
    });

  return usersInflight;
}

export async function createUser(payload: CreateUserPayload) {
  const token = getTokenOrThrow();

  const response = await fetch(getEndpoint(USERS_PATH), {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await parseApiResponse<CreateUserResponse>(response, "Failed to create user.");
  if (result.data) {
    updateUsersCacheWithCreatedUser(mapUserToUI(result.data));
  } else {
    invalidateUsersCache();
  }

  return result;
}
