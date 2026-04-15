"use client";

import { toast } from "@/components/ui/use-toast";

export function showError(message = "Something went wrong. Please try again.") {
  toast({ title: message, duration: 3000 });
}
