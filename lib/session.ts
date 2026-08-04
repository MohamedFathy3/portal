import { resetAppState } from "@/lib/appStateReset";

export type Role = "admin" | "customer_service" | "user";
export type Scope = "all" | "mine";

export type Session = {
  userId: string;
  role: Role;
  email: string;
  username: string;
  loginAt: string;
  token?: string;
};

export const SESSION_KEY = "pfs_session_v1";
export const AUTH_TOKEN_KEY = "auth_token";

export function readSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function writeSession(session: Session) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  window.dispatchEvent(new Event("session-changed"));
}

export function clearSession() {
  if (typeof window === "undefined") return;
  resetAppState();
  window.localStorage.removeItem(SESSION_KEY);
  window.localStorage.removeItem(AUTH_TOKEN_KEY);
  window.dispatchEvent(new Event("session-changed"));
}

export function getScopeFromSession(): Scope {
  const s = readSession();
  return s?.role === "admin" ? "all" : "mine";
}

export function getSessionToken(): string | null {
  if (typeof window === "undefined") return null;

  const session = readSession();
  if (session?.token) {
    return session.token;
  }

  return window.localStorage.getItem(AUTH_TOKEN_KEY);
}

export function buildSession(session: {
  userId: string | number;
  role: Role;
  email: string;
  username: string;
  token?: string;
  loginAt?: string;
}): Session {
  return {
    userId: String(session.userId),
    role: session.role,
    email: session.email,
    username: session.username,
    loginAt: session.loginAt ?? new Date().toISOString(),
    token: session.token,
  };
}

export function syncSession(session: Session) {
  if (typeof window === "undefined") return;

  const currentSession = readSession();
  const currentToken = getSessionToken();
  const nextToken = session.token ?? null;
  const scopeChanged =
    currentSession?.userId !== session.userId ||
    currentToken !== nextToken;

  if (scopeChanged) {
    resetAppState();
  }

  if (session.token) {
    window.localStorage.setItem(AUTH_TOKEN_KEY, session.token);
  }

  writeSession(session);
}
