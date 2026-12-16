import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "outline" | "ghost" | "trade";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

const BASE_STYLES =
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-sans font-medium transition-[color,background-color,border-color,opacity] duration-200 disabled:cursor-not-allowed disabled:opacity-40";

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary: "bg-ink text-bg hover:opacity-85",
  outline:
    "border border-line-strong bg-transparent text-ink hover:bg-surface-sunken",
  ghost: "text-muted hover:text-ink",
  trade: "bg-trade text-white hover:opacity-90",
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  sm: "h-8 px-3.5 text-xs",
  md: "h-10 px-5 text-[13px]",
  lg: "h-11 px-6 text-sm",
};

export function buttonStyles({
  variant = "primary",
  size = "md",
  className,
}: ButtonStyleOptions = {}): string {
  return cn(BASE_STYLES, VARIANT_STYLES[variant], SIZE_STYLES[size], className);
}

interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    ButtonStyleOptions {}

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonStyles({ variant, size, className })}
      {...props}
    />
  );
}
