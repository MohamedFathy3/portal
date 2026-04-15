"use client";

import { useToast } from "@/components/ui/use-toast";

export function Toaster() {
  const { toasts } = useToast();

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div className="fixed right-4 top-4 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map((item) => (
        <div
          key={item.id}
          className="pointer-events-auto rounded-md border bg-white px-4 py-3 text-sm shadow-lg"
        >
          {item.title}
        </div>
      ))}
    </div>
  );
}
