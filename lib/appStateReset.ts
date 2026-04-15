const resetHandlers = new Set<() => void>();

export function registerAppStateReset(handler: () => void) {
  resetHandlers.add(handler);

  return () => {
    resetHandlers.delete(handler);
  };
}

export function resetAppState() {
  for (const handler of resetHandlers) {
    try {
      handler();
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.error("App state reset failed:", error);
      }
    }
  }
}
