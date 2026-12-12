"use client";

import * as React from "react";
import { CircleNotch } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import { soundEngine } from "@/lib/sound";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  silent?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-xs gap-1.5 rounded-[var(--radius-sm)]",
  md: "h-11 px-5 text-sm gap-2 rounded-[var(--radius-md)]",
  lg: "h-12 px-6 text-[0.95rem] gap-2.5 rounded-[var(--radius-md)]",
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "btn-tactile-primary font-bold tracking-[-0.01em]",
  secondary: "btn-tactile-secondary font-semibold",
  ghost:
    "bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)] active:scale-[0.98] transition-[background-color,color,transform] duration-150 font-semibold",
  danger: "btn-tactile-danger font-bold",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      silent = false,
      disabled,
      leftIcon,
      rightIcon,
      onClick,
      children,
      type = "button",
      ...props
    },
    ref,
  ) => {
    const isDisabled = disabled || loading;

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (isDisabled) return;
      if (!silent) {
        soundEngine.play("click");
      }
      onClick?.(e);
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        onClick={handleClick}
        aria-busy={loading || undefined}
        className={cn(
          "focus-ring inline-flex shrink-0 items-center justify-center whitespace-nowrap select-none cursor-pointer",
          "disabled:opacity-45 disabled:pointer-events-none disabled:shadow-none",
          SIZE_CLASSES[size],
          VARIANT_CLASSES[variant],
          className,
        )}
        {...props}
      >
        {loading ? (
          <CircleNotch
            weight="bold"
            className="size-4 animate-spin shrink-0"
            aria-hidden="true"
          />
        ) : (
          leftIcon && <span className="shrink-0">{leftIcon}</span>
        )}
        <span>{children}</span>
        {!loading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
      </button>
    );
  },
);

Button.displayName = "Button";
