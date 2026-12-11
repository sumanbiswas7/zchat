import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

/** Shared look for Input and Textarea. */
export const fieldClasses =
  "w-full rounded-md border border-border bg-background px-3 text-sm text-foreground shadow-raised-subtle transition " +
  "placeholder:text-subtle-foreground " +
  "focus-visible:border-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring " +
  "disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(fieldClasses, "h-10", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(fieldClasses, "min-h-24 py-2", className)} {...props} />;
}

export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label className={cn("text-sm font-medium text-foreground", className)} {...props} />;
}
