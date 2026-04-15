"use client";

import { toast } from "@/components/ui/use-toast";

export function showSuccess(message = "Saved successfully") {
  toast({ title: message, duration: 2500 });
}
