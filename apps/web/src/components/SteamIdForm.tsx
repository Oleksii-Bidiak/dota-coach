import { useState, type FormEvent } from "react";

interface SteamIdFormProps {
  onSubmit: (steamAccountId: number) => void;
}

/** Manual Steam account id entry — the v1a "link" step (spec 0001). */
export function SteamIdForm({ onSubmit }: SteamIdFormProps) {
  const [value, setValue] = useState("");
  const parsed = Number(value.trim());
  const isValid = Number.isInteger(parsed) && parsed > 0;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isValid) onSubmit(parsed);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <label htmlFor="steam-id" className="text-sm text-slate-400">
        Steam account ID (the number in your Dota profile URL)
      </label>
      <div className="flex gap-2">
        <input
          id="steam-id"
          inputMode="numeric"
          autoComplete="off"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="e.g. 86745912"
          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100 placeholder:text-slate-600 focus:border-slate-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!isValid}
          className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Load matches
        </button>
      </div>
      <p className="text-xs text-slate-500">
        Your profile must have “Expose Public Match Data” enabled in Dota 2.
      </p>
    </form>
  );
}
