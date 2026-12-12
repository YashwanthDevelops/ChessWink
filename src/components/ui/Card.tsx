import * as React from "react";
import { cn } from "@/lib/cn";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
}

const PAD_CLASSES = {
  none: "",
  sm: "p-3.5",
  md: "p-5",
  lg: "p-6",
};

export function Card({
  className,
  interactive = false,
  padding = "md",
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "surface-card",
        PAD_CLASSES[padding],
        interactive &&
          "transition-[border-color,transform,background-color] duration-150 hover:border-[var(--border-strong)] hover:-translate-y-[1px]",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
