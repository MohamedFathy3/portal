"use client";

import { useEffect, useState } from "react";

export type ToastItem = {
  id: number;
  title: string;
  duration?: number;
};

type ToastInput = {
  title: string;
  duration?: number;
};

let nextToastId = 1;
const listeners = new Set<(toasts: ToastItem[]) => void>();
let currentToasts: ToastItem[] = [];

function emit() {
  for (const listener of listeners) {
    listener(currentToasts);
  }
}

function dismiss(id: number) {
  currentToasts = currentToasts.filter((toast) => toast.id !== id);
  emit();
}

export function toast(input: ToastInput) {
  const id = nextToastId++;
  const duration = input.duration ?? 2500;

  currentToasts = [...currentToasts, { id, title: input.title, duration }];
  emit();

  window.setTimeout(() => {
    dismiss(id);
  }, duration);

  return { id, dismiss: () => dismiss(id) };
}

export function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>(currentToasts);

  useEffect(() => {
    listeners.add(setToasts);
    return () => {
      listeners.delete(setToasts);
    };
  }, []);

  return {
    toasts,
    toast,
    dismiss,
  };
}
