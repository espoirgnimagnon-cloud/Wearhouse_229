import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "default"
  | "new"
  | "limited"
  | "sale"
  | "demo3d"
  | "stock"
  | "status";

export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "brass";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  /** Permet de nuancer les variantes `stock` et `status`. */
  tone?: BadgeTone;
  /** Affiche un discret point de statut géométrique. */
  dot?: boolean;
  icon?: ReactNode;
}

const variantStyles: Record<BadgeVariant, string> = {
  default: "border-border bg-cream/90 text-obsidian",
  new: "border-obsidian/20 bg-ivory/95 text-obsidian",
  limited: "border-brass/45 bg-brass-soft text-brass-dark",
  sale: "border-danger/35 bg-danger-soft text-danger",
  demo3d: "border-obsidian bg-obsidian text-alabaster",
  stock: "border-border bg-ivory/95 text-obsidian",
  status: "border-border bg-cream/80 text-taupe",
};

const toneStyles: Record<BadgeTone, string> = {
  neutral: "border-border bg-cream/90 text-taupe",
  success: "border-success/30 bg-success-soft text-success",
  warning: "border-warning/35 bg-warning-soft text-warning",
  danger: "border-danger/35 bg-danger-soft text-danger",
  brass: "border-brass/40 bg-brass-soft text-brass-dark",
};

const dotColors: Record<BadgeTone, string> = {
  neutral: "bg-taupe",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  brass: "bg-brass",
};

export function Badge({
  variant = "default",
  tone,
  dot = false,
  icon,
  className,
  children,
  ...props
}: BadgeProps) {
  const effectiveTone: BadgeTone =
    tone ??
    (variant === "limited"
      ? "brass"
      : variant === "sale"
        ? "danger"
        : variant === "stock"
          ? "success"
          : "neutral");

  const resolvedStyle =
    (variant === "stock" || variant === "status") && tone
      ? toneStyles[tone]
      : variant === "stock"
        ? toneStyles.success
        : variantStyles[variant];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-none border px-2 py-0.5",
        "font-sans text-[10px] font-medium leading-none uppercase tracking-[0.15em]",
        "whitespace-nowrap select-none",
        resolvedStyle,
        className
      )}
      {...props}
    >
      {dot && (
        <span
          className={cn(
            "h-1.5 w-1.5 shrink-0 rounded-full",
            variant === "demo3d" ? "bg-brass" : dotColors[effectiveTone]
          )}
          aria-hidden="true"
        />
      )}
      {icon && (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {icon}
        </span>
      )}
      <span>{children}</span>
    </span>
  );
}
