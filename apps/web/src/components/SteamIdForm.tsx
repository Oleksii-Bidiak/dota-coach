import { parseSteamAccountId } from "@dotacoach/core";
import { Button } from "@dotacoach/ui";
import { useState, type FormEvent } from "react";

import { useUiStrings } from "../i18n";

interface SteamIdFormProps {
  onSubmit: (steamAccountId: number) => void;
}

const FIELD_ID = "steam-id";
const HINT_ID = "steam-id-hint";
const ERROR_ID = "steam-id-error";

/**
 * Manual Steam account entry — the v1a "link" step (spec 0001). Accepts a
 * Steam32 id, a Steam64 id, or a profile URL (SPEC-0002).
 */
export function SteamIdForm({ onSubmit }: SteamIdFormProps) {
  const t = useUiStrings();
  const [value, setValue] = useState("");
  const parsed = parseSteamAccountId(value);
  const isValid = parsed !== undefined;
  // Only after something was typed: an empty field is not a mistake, and
  // shouting at someone who has not started yet is its own kind of broken.
  const showError = value.trim().length > 0 && !isValid;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (parsed !== undefined) onSubmit(parsed);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <label htmlFor={FIELD_ID} className="text-sm text-muted">
        {t.steamIdLabel}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id={FIELD_ID}
          autoComplete="off"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={t.steamIdPlaceholder}
          aria-invalid={showError}
          // Points at the error when there is one, at the hint otherwise —
          // so the reason a value was rejected is read out with the field
          // rather than left for the user to infer from a dimmed button.
          aria-describedby={showError ? ERROR_ID : HINT_ID}
          className={`w-full border bg-panel px-3 py-2 text-hi placeholder:text-dim focus:outline-none ${
            showError
              ? "border-negative-line focus:border-negative"
              : "border-hairline-hi focus:border-hairline-hi"
          }`}
        />
        <Button type="submit" variant="primary" disabled={!isValid}>
          {t.loadMatches}
        </Button>
      </div>
      {showError && (
        <p id={ERROR_ID} role="alert" className="text-xs text-negative">
          {t.steamIdInvalid}
        </p>
      )}
      <p id={HINT_ID} className="text-xs text-dim">
        {t.exposeHint}
      </p>
    </form>
  );
}
