"use client";

import { useId, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface BaseFieldProps {
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  containerClassName?: string;
}

const fieldBaseClasses =
  "w-full rounded-none border border-border bg-ivory/75 px-3.5 font-sans text-[14px] text-obsidian " +
  "placeholder:text-taupe-light transition-colors duration-200 ease-[var(--ease-wearhouse)] " +
  "hover:border-border-strong " +
  "focus:border-brass focus:bg-ivory focus:outline-none focus:ring-1 focus:ring-brass/40 " +
  "disabled:cursor-not-allowed disabled:bg-cream disabled:text-taupe disabled:opacity-75";

const fieldErrorClasses =
  "border-danger text-obsidian focus:border-danger focus:ring-danger/30 hover:border-danger";

function FieldLabel({
  htmlFor,
  label,
  required,
}: {
  htmlFor: string;
  label?: string;
  required?: boolean;
}) {
  if (!label) return null;
  return (
    <label
      htmlFor={htmlFor}
      className="mb-2 block font-sans text-[11px] font-medium uppercase tracking-[0.16em] text-obsidian"
    >
      {label}
      {required && (
        <span className="ml-1 text-brass" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}

function FieldMessage({
  id,
  error,
  hint,
}: {
  id: string;
  error?: string;
  hint?: string;
}) {
  if (error) {
    return (
      <p id={id} role="alert" className="mt-1.5 font-sans text-[12px] text-danger">
        {error}
      </p>
    );
  }
  if (hint) {
    return (
      <p id={id} className="mt-1.5 font-sans text-[12px] text-taupe">
        {hint}
      </p>
    );
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/*                                   Input                                    */
/* -------------------------------------------------------------------------- */

export interface InputProps
  extends ComponentPropsWithoutRef<"input">,
    BaseFieldProps {
  leftIcon?: ReactNode;
  rightSlot?: ReactNode;
}

export function Input({
  id,
  label,
  hint,
  error,
  required,
  leftIcon,
  rightSlot,
  className,
  containerClassName,
  ...props
}: InputProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const messageId = `${fieldId}-message`;

  return (
    <div className={cn("w-full", containerClassName)}>
      <FieldLabel htmlFor={fieldId} label={label} required={required} />
      <div className="relative flex items-center">
        {leftIcon && (
          <span
            className="pointer-events-none absolute left-3.5 inline-flex items-center text-taupe"
            aria-hidden="true"
          >
            {leftIcon}
          </span>
        )}
        <input
          id={fieldId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? messageId : undefined}
          className={cn(
            fieldBaseClasses,
            "h-11",
            leftIcon && "pl-10",
            rightSlot && "pr-11",
            error && fieldErrorClasses,
            className
          )}
          {...props}
        />
        {rightSlot && (
          <span className="absolute right-3 inline-flex items-center text-taupe">
            {rightSlot}
          </span>
        )}
      </div>
      <FieldMessage id={messageId} error={error} hint={hint} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Textarea                                  */
/* -------------------------------------------------------------------------- */

export interface TextareaProps
  extends ComponentPropsWithoutRef<"textarea">,
    BaseFieldProps {}

export function Textarea({
  id,
  label,
  hint,
  error,
  required,
  rows = 4,
  className,
  containerClassName,
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const messageId = `${fieldId}-message`;

  return (
    <div className={cn("w-full", containerClassName)}>
      <FieldLabel htmlFor={fieldId} label={label} required={required} />
      <textarea
        id={fieldId}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? messageId : undefined}
        className={cn(
          fieldBaseClasses,
          "min-h-[112px] resize-y py-3 leading-relaxed",
          error && fieldErrorClasses,
          className
        )}
        {...props}
      />
      <FieldMessage id={messageId} error={error} hint={hint} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   Select                                   */
/* -------------------------------------------------------------------------- */

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends ComponentPropsWithoutRef<"select">,
    BaseFieldProps {
  options?: SelectOption[];
  placeholder?: string;
}

export function Select({
  id,
  label,
  hint,
  error,
  required,
  options,
  placeholder,
  className,
  containerClassName,
  children,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const messageId = `${fieldId}-message`;

  return (
    <div className={cn("w-full", containerClassName)}>
      <FieldLabel htmlFor={fieldId} label={label} required={required} />
      <div className="relative flex items-center">
        <select
          id={fieldId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? messageId : undefined}
          className={cn(
            fieldBaseClasses,
            "h-11 appearance-none pr-10",
            error && fieldErrorClasses,
            className
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled={required}>
              {placeholder}
            </option>
          )}
          {options
            ? options.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  disabled={opt.disabled}
                >
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3.5 h-4 w-4 text-taupe"
          aria-hidden="true"
        />
      </div>
      <FieldMessage id={messageId} error={error} hint={hint} />
    </div>
  );
}
