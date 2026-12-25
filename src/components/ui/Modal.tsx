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

export type ModalSize = "sm" | "md" | "lg" | "xl" | "full";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: ModalSize;
  hideCloseButton?: boolean;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  className?: string;
  contentClassName?: string;
}

const sizeClasses: Record<ModalSize, string> = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
  full: "max-w-[calc(100vw-2rem)] h-[calc(100dvh-2rem)]",
};

const WEARHOUSE_EASE = [0.22, 1, 0.36, 1] as const;

const emptySubscribe = () => () => {};

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  hideCloseButton = false,
  closeOnBackdrop = true,
  closeOnEscape = true,
  className,
  contentClassName,
}: ModalProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const prefersReducedMotion = useReducedMotion();
  const titleId = useId();
  const descriptionId = useId();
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

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="presentation"
        >
          {/* Backdrop minéral */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.24 }}
            onClick={closeOnBackdrop ? onClose : undefined}
            aria-hidden="true"
            className="fixed inset-0 bg-obsidian/45 backdrop-blur-[3px]"
          />

          {/* Panneau de dialogue */}
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            aria-describedby={description ? descriptionId : undefined}
            initial={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 0, y: 14, scale: 0.985 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 10, scale: 0.985 }
            }
            transition={{
              duration: prefersReducedMotion ? 0 : 0.3,
              ease: WEARHOUSE_EASE,
            }}
            className={cn(
              "relative z-10 flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden",
              "border border-border bg-alabaster text-obsidian shadow-[0_24px_60px_-20px_rgba(20,19,17,0.24)]",
              "focus:outline-none sm:max-h-[calc(100dvh-3rem)]",
              sizeClasses[size],
              className
            )}
          >
            {(title || description || !hideCloseButton) && (
              <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-6 py-5 sm:px-7">
                <div className="min-w-0">
                  {title && (
                    <h2
                      id={titleId}
                      className="font-serif text-[1.6rem] leading-tight text-obsidian"
                    >
                      {title}
                    </h2>
                  )}
                  {description && (
                    <p
                      id={descriptionId}
                      className="mt-1 font-sans text-[13px] leading-relaxed text-taupe"
                    >
                      {description}
                    </p>
                  )}
                </div>
                {!hideCloseButton && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Fermer la fenêtre"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-transparent text-taupe transition-colors duration-200 hover:border-border hover:bg-cream hover:text-obsidian focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brass"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            <div
              className={cn(
                "min-h-0 flex-1 overflow-y-auto px-6 py-6 sm:px-7",
                contentClassName
              )}
            >
              {children}
            </div>

            {footer && (
              <div className="shrink-0 border-t border-border bg-cream/60 px-6 py-4 sm:px-7">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
