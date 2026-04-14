"use client";

import * as React from "react";
import { createUser, invalidateUsersCache } from "@/lib/api/users";

type CreateUserInput = {
  name: string;
  email: string;
  password: string;
  role: "user" | "customer_service" | "admin";
};

export function useCreateUser() {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const submit = React.useCallback(async (input: CreateUserInput) => {
    setLoading(true);
    setError(null);

    try {
      const response = await createUser(input);
      invalidateUsersCache();
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to create user.";
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    createUser: submit,
    loading,
    error,
  };
}
