import type { ReactNode } from "react";

export interface ButtonProps {
  children: ReactNode;
  onClick?: () => void;
  /** Submit buttons drive a form; everything else is an explicit action. */
  type?: "button" | "submit";
  disabled?: boolean;
  /**
   * `primary` is the one action a screen is asking for; `secondary` is an
   * available action that is not the point of the screen; `quiet` reads as a
   * link and carries no surface.
   */
  variant?: "primary" | "secondary" | "quiet";
  className?: string;
}

const SOLID =
  "rounded-lg px-4 py-2 font-medium text-white transition disabled:cursor-not-allowed disabled:opacity-40";

const VARIANTS: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary: `${SOLID} bg-emerald-600 hover:bg-emerald-500`,
  secondary: `${SOLID} bg-slate-700 hover:bg-slate-600`,
  quiet:
    "text-sm text-slate-400 underline-offset-2 transition hover:underline disabled:cursor-not-allowed disabled:opacity-40",
};

/**
 * The app's buttons differed only in colour — hover, transition and the
 * disabled treatment were copied byte for byte. Keeping the disabled styling
 * in one place also keeps it honest: a disabled control that still looks
 * clickable is an accessibility problem, not a cosmetic one.
 */
export function Button({
  children,
  onClick,
  type = "button",
  disabled = false,
  variant = "secondary",
  className = "",
}: ButtonProps) {
  return (
    <button
      type={type === "submit" ? "submit" : "button"}
      onClick={onClick}
      disabled={disabled}
      className={`${VARIANTS[variant]} ${className}`}
    >
      {children}
    </button>
  );
}
