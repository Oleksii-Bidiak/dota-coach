import { parseSteamAccountId } from "@dotacoach/core";
import { useState, type FormEvent } from "react";

import { useUiStrings } from "../i18n";

interface SteamIdFormProps {
  onSubmit: (steamAccountId: number) => void;
}

/**
 * Manual Steam account entry — the v1a "link" step (spec 0001). Accepts a
 * Steam32 id, a Steam64 id, or a profile URL (SPEC-0002).
 */
export function SteamIdForm({ onSubmit }: SteamIdFormProps) {
  const t = useUiStrings();
  const [value, setValue] = useState("");
  const parsed = parseSteamAccountId(value);
  const isValid = parsed !== undefined;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (parsed !== undefined) onSubmit(parsed);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <label htmlFor="steam-id" className="text-sm text-slate-400">
        {t.steamIdLabel}
      </label>
      <div className="flex gap-2">
        <input
          id="steam-id"
          autoComplete="off"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={t.steamIdPlaceholder}
          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100 placeholder:text-slate-600 focus:border-slate-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!isValid}
          className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {t.loadMatches}
        </button>
      </div>
      <p className="text-xs text-slate-500">{t.exposeHint}</p>
    </form>
  );
}
