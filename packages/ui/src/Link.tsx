import type { ReactNode } from "react";

export interface LinkProps {
  children: ReactNode;
  /** A destination, not a tag name — the same reason `AppShell` takes `href`. */
  href: string;
  /**
   * `inline` is a link inside prose and looks like one; `quiet` carries body
   * colour until hover, for a link that would otherwise speckle a dense list.
   */
  variant?: "inline" | "quiet";
  /** Opens elsewhere. Carries `rel` so the new tab cannot reach back. */
  external?: boolean;
}

/**
 * A link, in the accent, underlined.
 *
 * **No screen uses this yet** (SPEC-0062 §b) — `apps/web` still writes its two
 * links by hand.
 *
 * The accent here means «interactive», never «good»: that is the positive tone,
 * and confusing the two is the one thing a sweep could not automate.
 */
export function Link({
  children,
  href,
  variant = "inline",
  external = false,
}: LinkProps) {
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer noopener" : undefined}
      className={`underline underline-offset-[3px] transition-colors ${
        variant === "quiet"
          ? "text-body no-underline hover:text-accent hover:underline"
          : "text-accent hover:text-accent-hover"
      }`}
    >
      {children}
    </a>
  );
}
