import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-sm";

export type ButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

const base =
  "inline-flex cursor-pointer items-center justify-center gap-2 font-medium whitespace-nowrap transition " +
  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring " +
  "disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-linear-to-b from-accent-top to-accent text-accent-foreground shadow-raised hover:brightness-115 active:brightness-95",
  secondary:
    "border border-border bg-background text-foreground shadow-raised-subtle hover:bg-muted active:bg-border",
  ghost: "text-foreground hover:bg-muted active:bg-border",
  danger:
    "bg-linear-to-b from-danger-top to-danger text-danger-foreground shadow-raised hover:brightness-110 active:brightness-95",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-8 rounded-sm px-3 text-[13px]",
  md: "h-10 rounded-md px-4 text-sm",
  lg: "h-12 rounded-lg px-5 text-[15px]",
  // Icon-only button: always pass an aria-label.
  icon: "size-10 rounded-md",
  "icon-sm": "size-8 rounded-sm",
};

/** The button look as a class string, for elements that must not be a <button>, such as a link (<a>). */
export function buttonClasses({ variant = "primary", size = "md" }: { variant?: ButtonVariant; size?: ButtonSize } = {}) {
  return cn(base, variants[variant], sizes[size]);
}

export function Button({ variant = "primary", size = "md", type = "button", className, ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonClasses({ variant, size }), className)} {...props} />;
}
