"use client";

import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "accent"
  | "whatsapp"
  | "outline"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ComponentPropsWithoutRef<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-obsidian text-alabaster border border-obsidian hover:bg-obsidian-soft hover:border-obsidian-soft active:bg-obsidian",
  secondary:
    "bg-cream text-obsidian border border-border hover:bg-studio hover:border-border-strong",
  ghost:
    "bg-transparent text-obsidian border border-transparent hover:bg-cream/80 hover:text-obsidian",
  accent:
    "bg-brass text-ivory border border-brass hover:bg-brass-dark hover:border-brass-dark",
  whatsapp:
    "bg-whatsapp text-ivory border border-whatsapp hover:bg-whatsapp-hover hover:border-whatsapp-hover",
  outline:
    "bg-transparent text-obsidian border border-obsidian/80 hover:bg-obsidian hover:text-alabaster",
  danger:
    "bg-danger text-ivory border border-danger hover:bg-danger/90 hover:border-danger/90",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-[11px] tracking-[0.14em] gap-2",
  md: "h-11 px-6 text-[11.5px] tracking-[0.16em] gap-2.5",
  lg: "h-[52px] px-8 text-[12px] tracking-[0.18em] gap-3",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  fullWidth = false,
  disabled,
  type = "button",
  leftIcon,
  rightIcon,
  className,
  children,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-none font-sans font-medium uppercase whitespace-nowrap",
        "transition-colors duration-200 ease-[var(--ease-wearhouse)]",
        "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brass focus-visible:ring-offset-2 focus-visible:ring-offset-alabaster",
        "disabled:cursor-not-allowed disabled:opacity-50",
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && "w-full",
        className
      )}
      {...props}
    >
      {loading ? (
        <Loader2
          className={cn(
            "animate-spin shrink-0",
            size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"
          )}
          aria-hidden="true"
        />
      ) : (
        leftIcon && (
          <span className="inline-flex shrink-0 items-center" aria-hidden="true">
            {leftIcon}
          </span>
        )
      )}
      <span>{children}</span>
      {!loading && rightIcon && (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {rightIcon}
        </span>
      )}
    </button>
  );
}
