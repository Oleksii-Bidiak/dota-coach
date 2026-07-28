import { useQuery } from "@tanstack/react-query";
import {
  Button,
  Card,
  Chip,
  SectionHeading,
  type ChipTone,
} from "@dotacoach/ui";
import { useState } from "react";

import { SteamIdForm } from "./SteamIdForm";
import {
  fetchAdminStats,
  fetchIngestRuns,
  openAccountAsOperator,
  startIngest,
  type IngestRun,
  type IngestStart,
} from "../api";

/**
 * The operator console (SPEC-0011). Deliberately outside the i18n catalog:
 * its audience is one person, the RUNBOOK he reads alongside it is Ukrainian
 * too, and twenty keys nobody else sees would be ceremony rather than
 * localisation.
 *
 * The operator secret lives in React state and nowhere else — not
 * localStorage, so closing the tab forgets it. A page refresh costs one
 * re-type, which is the correct price for a credential whose loss means
 * someone can burn the day's vendor quota.
 */

/** While something is running the numbers move; otherwise polling is noise. */
const ACTIVE_POLL_MS = 5000;

const STATUS_TONES: Record<IngestRun["status"], ChipTone> = {
  running: "attention",
  done: "positive",
  failed: "negative",
  stopped: "neutral",
};

function RunRow({ run }: { run: IngestRun }) {
  return (
    <li>
      <Card padding="md">
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone={STATUS_TONES[run.status]}>{run.status}</Chip>
          <span className="font-medium text-slate-200">{run.cohort}</span>
          <span className="text-xs text-slate-500">
            {new Date(run.startedAt).toLocaleString()}
          </span>
        </div>
        <p className="mt-2 text-sm text-slate-300">
          знайдено {run.discovered} · вже було {run.alreadyCached} · завантажено{" "}
          {run.fetched} · пропущено {run.skipped} · викликів {run.callsSpent}
        </p>
        {run.stoppedEarly !== null && (
          <p className="mt-1 text-sm text-slate-400">
            зупинено рано: {run.stoppedEarly} — перезапуск продовжить з того ж
            місця
          </p>
        )}
        {run.error !== null && (
          <p className="mt-1 text-sm text-rose-300">{run.error}</p>
        )}
      </Card>
    </li>
  );
}

function Console({ token }: { token: string }) {
  const [cohort, setCohort] = useState<IngestStart["cohort"]>("public");
  const [count, setCount] = useState("100");
  const [steamAccountId, setSteamAccountId] = useState("");
  const [startError, setStartError] = useState<string | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const runs = useQuery({
    queryKey: ["admin", "runs"],
    queryFn: () => fetchIngestRuns(token),
    refetchInterval: (query) =>
      (query.state.data ?? []).some((run) => run.status === "running")
        ? ACTIVE_POLL_MS
        : false,
  });
  const stats = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: () => fetchAdminStats(token),
  });

  const active = (runs.data ?? []).some((run) => run.status === "running");

  const openAccount = async (steamAccountId: number) => {
    setLookupError(null);
    try {
      await openAccountAsOperator(token, steamAccountId);
      // A full navigation, not a route change: the app reads the session at
      // mount, and there is no router to tell it otherwise.
      window.location.assign("/");
    } catch (error) {
      setLookupError(error instanceof Error ? error.message : String(error));
    }
  };

  const submit = async () => {
    setStartError(null);
    const body: IngestStart =
      cohort === "account"
        ? { cohort, steamAccountId: Number(steamAccountId) }
        : { cohort, count: Number(count) };
    try {
      await startIngest(token, body);
      await runs.refetch();
    } catch (error) {
      setStartError(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Запуск інжесту" className="flex flex-col gap-3">
        <SectionHeading>Запустити інжест</SectionHeading>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            когорта
            <select
              value={cohort}
              onChange={(event) =>
                setCohort(event.target.value as IngestStart["cohort"])
              }
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
            >
              <option value="public">public</option>
              <option value="high-mmr">high-mmr</option>
              <option value="account">account</option>
            </select>
          </label>
          {cohort === "account" ? (
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              steam32
              <input
                value={steamAccountId}
                onChange={(event) => setSteamAccountId(event.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
              />
            </label>
          ) : (
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              скільки ігор
              <input
                value={count}
                onChange={(event) => setCount(event.target.value)}
                className="w-28 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
              />
            </label>
          )}
          <Button
            variant="primary"
            onClick={() => void submit()}
            disabled={active}
          >
            Запустити
          </Button>
        </div>
        {active && (
          <p className="text-xs text-slate-500">
            Прогін уже йде. Один за раз — паралельні конкурували б за ту саму
            безкоштовну квоту.
          </p>
        )}
        {startError !== null && (
          <p role="alert" className="text-sm text-rose-300">
            {startError}
          </p>
        )}
      </section>

      <section aria-label="Прогони" className="flex flex-col gap-3">
        <SectionHeading>Прогони</SectionHeading>
        {runs.isLoading && (
          <p role="status" aria-live="polite" className="text-slate-400">
            Читаю прогони…
          </p>
        )}
        {runs.isError && (
          <p role="alert" className="text-sm text-rose-300">
            {(runs.error as Error).message}
          </p>
        )}
        {runs.isSuccess &&
          (runs.data.length === 0 ? (
            <p className="text-sm text-slate-400">Прогонів ще не було.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {runs.data.map((run) => (
                <RunRow key={run.id} run={run} />
              ))}
            </ul>
          ))}
      </section>

      <section aria-label="Відкрити акаунт" className="flex flex-col gap-3">
        <SectionHeading>Подивитись акаунт</SectionHeading>
        <p className="text-xs text-slate-500">
          Відкриває звичайний застосунок від імені цього акаунта. Сесія
          НЕпідтверджена — читати можна, видалити не можна (це лише через
          `pnpm gdpr:delete` з подвійним підтвердженням).
        </p>
        {/* Reused rather than reinvented: it already parses a Steam32, a
            Steam64 or a pasted profile URL, and it is tested. */}
        <SteamIdForm onSubmit={(id) => void openAccount(id)} />
        {lookupError !== null && (
          <p role="alert" className="text-sm text-rose-300">
            {lookupError}
          </p>
        )}
      </section>

      <section aria-label="Стан корпусу" className="flex flex-col gap-3">
        <SectionHeading>Корпус і витрати</SectionHeading>
        {stats.isSuccess && (
          <Card padding="md">
            <ul className="flex flex-col gap-1 text-sm text-slate-300">
              {stats.data.corpus.map((row) => (
                <li key={row.cohort}>
                  {row.cohort}: {row.matches} матчів
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-slate-400">
              Виклики за 7 днів:{" "}
              {stats.data.usage.reduce((sum, row) => sum + row.calls, 0)}
            </p>
          </Card>
        )}
      </section>
    </div>
  );
}

export function AdminConsole() {
  const [token, setToken] = useState("");
  const [unlocked, setUnlocked] = useState(false);

  if (!unlocked) {
    return (
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (token.length > 0) setUnlocked(true);
        }}
      >
        <SectionHeading>Операторський доступ</SectionHeading>
        <label htmlFor="operator-token" className="text-sm text-slate-400">
          OPERATOR_TOKEN
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="operator-token"
            type="password"
            autoComplete="off"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            className="w-full max-w-md rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
          />
          <Button type="submit" variant="primary" disabled={token.length === 0}>
            Увійти
          </Button>
        </div>
        <p className="text-xs text-slate-500">
          Зберігається лише в пам'яті вкладки — оновлення сторінки його забуде.
        </p>
      </form>
    );
  }
  return <Console token={token} />;
}
