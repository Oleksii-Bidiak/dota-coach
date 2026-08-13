export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl" | "hero";

export interface AvatarProps {
  /** The name behind the face — the alt text, and the initials fallback. */
  name: string;
  src?: string;
  size?: AvatarSize;
  /**
   * Hero or item art, which is the ONE thing in this system allowed a radius
   * (2px) so it does not read as a sticker.
   */
  art?: boolean;
}

const BOXES: Record<AvatarSize, string> = {
  xs: "w-5 h-5",
  sm: "w-7 h-7",
  md: "w-9 h-9",
  lg: "w-12 h-12",
  xl: "w-[72px] h-[72px]",
  hero: "w-[104px] h-[104px]",
};

const INITIAL_SIZES: Record<AvatarSize, string> = {
  xs: "text-label-sm",
  sm: "text-label",
  md: "text-copy-3xs",
  lg: "text-copy-xs",
  xl: "text-quote",
  hero: "text-verdict-min",
};

/** Up to two initials — more than two stops being readable at 20px. */
function initialsOf(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

/**
 * A face, or the initials standing in for one.
 *
 * **No screen uses this yet** (SPEC-0062 §b): the API is transcribed from the
 * design system and no usage has pushed back on it.
 *
 * `name` is required even when a picture exists, because an image with no alt
 * text is invisible to a screen reader and there is no second place to get one.
 */
export function Avatar({ name, src, size = "md", art = false }: AvatarProps) {
  return (
    <span
      className={`inline-flex flex-none items-center justify-center overflow-hidden border border-hairline bg-raised font-mono font-bold text-dim ${BOXES[size]} ${INITIAL_SIZES[size]} ${art ? "rounded-art" : ""}`}
    >
      {src === undefined ? (
        initialsOf(name)
      ) : (
        <img src={src} alt={name} className="h-full w-full object-cover" />
      )}
    </span>
  );
}
