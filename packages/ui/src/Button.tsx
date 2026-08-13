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

/**
 * Disabled is opacity, never a grey colour — a greyed control invents a fifth
 * meaning next to the four tones, and it stops being legible at the contrast
 * floor. Nothing moves on press either: the hover state and the focus ring
 * carry the interaction.
 */
const SOLID =
  "border px-4 py-2 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35";

const VARIANTS: Record<NonNullable<ButtonProps["variant"]>, string> = {
  // The accent is the one colour that means "interactive". It never means
  // "good" — that is the positive tone.
  primary: `${SOLID} border-accent bg-accent text-accent-on hover:bg-accent-hover hover:glow-accent`,
  secondary: `${SOLID} border-hairline-hi bg-transparent text-body hover:bg-raised hover:text-hi`,
  quiet:
    "font-serif text-copy-sm italic text-accent transition-colors hover:text-accent-hover disabled:cursor-not-allowed disabled:opacity-35",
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
