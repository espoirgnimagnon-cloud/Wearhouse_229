"use client";

import {
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export type DrawerSide = "left" | "right";
export type DrawerSize = "sm" | "md" | "lg";

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  side?: DrawerSide;
  size?: DrawerSize;
  children: ReactNode;
  footer?: ReactNode;
  hideCloseButton?: boolean;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  className?: string;
  contentClassName?: string;
}

const sizeClasses: Record<DrawerSize, string> = {
  sm: "w-full max-w-[340px]",
  md: "w-full max-w-[440px]",
  lg: "w-full max-w-[540px]",
};

const WEARHOUSE_EASE = [0.22, 1, 0.36, 1] as const;

const emptySubscribe = () => () => {};

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  side = "right",
  size = "md",
  children,
  footer,
  hideCloseButton = false,
  closeOnBackdrop = true,
  closeOnEscape = true,
  className,
  contentClassName,
}: DrawerProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const prefersReducedMotion = useReducedMotion();
  const titleId = useId();
  const subtitleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    lastFocusedRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      panelRef.current?.focus({ preventScroll: true });
    }, 10);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (closeOnEscape && event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      lastFocusedRef.current?.focus?.({ preventScroll: true });
    };
  }, [open, closeOnEscape, onClose]);

  if (!mounted) return null;

  const isRight = side === "right";
  const hiddenX = isRight ? "100%" : "-100%";

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className={cn(
            "fixed inset-0 z-50 flex",
            isRight ? "justify-end" : "justify-start"
          )}
          role="presentation"
        >
          {/* Voile de fond */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.24 }}
            onClick={closeOnBackdrop ? onClose : undefined}
            aria-hidden="true"
            className="fixed inset-0 bg-obsidian/40 backdrop-blur-[2px]"
          />

          {/* Panneau latéral */}
          <motion.aside
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            aria-describedby={subtitle ? subtitleId : undefined}
            initial={prefersReducedMotion ? { opacity: 0 } : { x: hiddenX }}
            animate={prefersReducedMotion ? { opacity: 1 } : { x: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { x: hiddenX }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.34,
              ease: WEARHOUSE_EASE,
            }}
            className={cn(
              "relative z-10 flex h-[100dvh] flex-col bg-alabaster text-obsidian",
              isRight
                ? "border-l border-border shadow-[-18px_0_50px_-24px_rgba(20,19,17,0.2)]"
                : "border-r border-border shadow-[18px_0_50px_-24px_rgba(20,19,17,0.2)]",
              "focus:outline-none",
              sizeClasses[size],
              className
            )}
          >
            {(title || subtitle || !hideCloseButton) && (
              <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-6 py-5">
                <div className="min-w-0">
                  {title && (
                    <h2
                      id={titleId}
                      className="font-serif text-[1.5rem] leading-tight text-obsidian"
                    >
                      {title}
                    </h2>
                  )}
                  {subtitle && (
                    <p
                      id={subtitleId}
                      className="mt-1 font-sans text-[11px] uppercase tracking-[0.14em] text-taupe"
                    >
                      {subtitle}
                    </p>
                  )}
                </div>
                {!hideCloseButton && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Fermer le panneau"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-transparent text-taupe transition-colors duration-200 hover:border-border hover:bg-cream hover:text-obsidian focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brass"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            <div
              className={cn(
                "min-h-0 flex-1 overflow-y-auto px-6 py-6",
                contentClassName
              )}
            >
              {children}
            </div>

            {footer && (
              <div className="shrink-0 border-t border-border bg-cream/70 px-6 py-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
                {footer}
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
