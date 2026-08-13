import { heroIconUrl } from "@dotacoach/core";
import { useState } from "react";

/**
 * Hero portrait from Valve's static CDN (BACKLOG "Hero icons"). Decorative —
 * the hero name text always sits next to it, so `alt=""` and the whole img
 * disappears when the CDN is unreachable or the id is unknown (never a
 * broken-image glyph in front of a beta tester).
 */
export function HeroPortrait({ heroId }: { heroId: number }) {
  const [failed, setFailed] = useState(false);
  const url = heroIconUrl(heroId);
  if (url === undefined || failed) return null;
  return (
    <img
      src={url}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-7 w-12 rounded-art object-cover"
    />
  );
}
