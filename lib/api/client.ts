"use client";

import { getSessionToken } from "@/lib/session";

type ApiClientOptions = RequestInit & {
  timeoutMs?: number;
  fallbackMessage?: string;
  requireAuth?: boolean;
};

type ApiErrorContext = {
  url: string;
  status?: number;
  payload?: unknown;
  cause?: unknown;
};

export class ApiClientError extends Error {
  status?: number;
  payload?: unknown;

  constructor(message: string, context: ApiErrorContext = { url: "" }) {
    super(message);
    this.name = "ApiClientError";
    this.status = context.status;
    this.payload = context.payload;
    if (context.cause !== undefined) {
      this.cause = context.cause;
    }
  }
}

const DEFAULT_ERROR_MESSAGE = "Something went wrong. Please try again.";

function mapStatusToMessage(status?: number, fallbackMessage?: string) {
  if (status === 401) return "Unauthorized access.";
  if (status === 403) return "You do not have permission to perform this action.";
  if (status === 404) return "The requested data was not found.";
  if (status === 408) return "The request took too long. Please try again.";
  if (status === 422) return "Please check the entered data and try again.";
  if (status && status >= 500) return "Server error. Please try again later.";
  return fallbackMessage ?? DEFAULT_ERROR_MESSAGE;
}

function createTimeoutSignal(timeoutMs: number) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  return {
    signal: controller.signal,
    clear: () => window.clearTimeout(timeoutId),
  };
}

function isResponseStatusFailure(payload: unknown) {
  if (typeof payload !== "object" || payload === null || !("status" in payload)) {
    return false;
  }

  const status = payload.status;
  return typeof status === "number" && status >= 400;
}

function getPayloadStatus(payload: unknown) {
  if (typeof payload !== "object" || payload === null || !("status" in payload)) {
    return undefined;
  }

  return typeof payload.status === "number" ? payload.status : undefined;
}

function logApiError(context: ApiErrorContext) {
  if (process.env.NODE_ENV !== "development") return;

  try {
    console.error("API ERROR:", {
      url: context?.url,
      status: context?.status,
      payload: context?.payload,
    });
  } catch {
    // prevent any crash caused by logging
  }
}

function buildRequestHeaders(headers?: HeadersInit, attachAuthorization = true) {
  const requestHeaders = new Headers(headers);
  if (!requestHeaders.has("Accept")) {
    requestHeaders.set("Accept", "application/json");
  }

  const token = getSessionToken();
  if (attachAuthorization && token && !requestHeaders.has("Authorization")) {
    requestHeaders.set("Authorization", `Bearer ${token}`);
  }

  return requestHeaders;
}

export async function apiClient<T = unknown>(url: string, options: ApiClientOptions = {}) {
  const {
    timeoutMs = 15000,
    fallbackMessage = DEFAULT_ERROR_MESSAGE,
    requireAuth = true,
    headers,
    signal,
    ...requestInit
  } = options;

  const timeout = !signal && typeof window !== "undefined" ? createTimeoutSignal(timeoutMs) : null;

  try {
    const token = getSessionToken();
    if (requireAuth && !token) {
      const error = new ApiClientError("Unauthorized access.", {
        url,
        status: 401,
      });
      logApiError({
        url,
        status: 401,
        cause: error,
      });
      throw error;
    }

    const response = await fetch(url, {
      ...requestInit,
      headers: buildRequestHeaders(headers, requireAuth),
      signal: signal ?? timeout?.signal,
    });

    const payload = await response.json().catch((error) => {
      throw new ApiClientError(DEFAULT_ERROR_MESSAGE, {
        url,
        status: response.status,
        cause: error,
      });
    });

    const payloadStatus = getPayloadStatus(payload);
    const failed = !response.ok || isResponseStatusFailure(payload);

    if (failed) {
      const safeMessage = mapStatusToMessage(response.status || payloadStatus, fallbackMessage);
      const error = new ApiClientError(safeMessage, {
        url,
        status: response.status || payloadStatus,
        payload,
      });
      logApiError({
        url,
        status: response.status || payloadStatus,
        payload,
        cause: error,
      });
      throw error;
    }

    return payload as T;
  } catch (error) {
    timeout?.clear();

    if (error instanceof ApiClientError) {
      throw error;
    }

    const isAbort = error instanceof DOMException && error.name === "AbortError";
    const safeMessage = isAbort
      ? "The request took too long. Please try again."
      : fallbackMessage;

    logApiError({
      url,
      cause: error,
    });

    throw new ApiClientError(safeMessage, {
      url,
      cause: error,
    });
  } finally {
    timeout?.clear();
  }
}
