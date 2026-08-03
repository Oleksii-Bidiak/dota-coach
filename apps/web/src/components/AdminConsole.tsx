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
  fetchEntitlements,
  fetchIngestRuns,
  grantEntitlement,
  INTERACTIVE_CALL_FLOOR,
  openAccountAsOperator,
  revokeEntitlement,
  startCapture,
  startIngest,
  type AdminStats,
  type CaptureCoverage,
  type CapturePlan,
  type CaptureStart,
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

/** Today's spend for one vendor, out of the seven-day usage table. */
function spentToday(stats: AdminStats | undefined, vendor: string): number {
  const today = new Date().toISOString().slice(0, 10);
  return (stats?.usage ?? [])
    .filter((row) => row.vendor === vendor && row.day === today)
    .reduce((sum, row) => sum + row.calls, 0);
}

const coverageLabel = (coverage: CaptureCoverage): string =>
  coverage.status === "no-data"
    ? // Never "100%" on 0/0 — an account with nothing recent is not perfectly
      // covered, it is unmeasurable.
      "немає даних"
    : `${coverage.captured}/${coverage.inWindow} (${coverage.pct}%)`;

/**
 * «Захоплення playback» (SPEC-0036 §f). Rights on the left, the thing that
 * spends money on the right, and the burn-down under both — because the one
 * mistake this panel exists to prevent is promising capture we cannot pay for.
 */
function CapturePanel({
  token,
  stats,
  runActive,
  onStarted,
}: {
  token: string;
  stats: AdminStats | undefined;
  runActive: boolean;
  onStarted: () => void;
}) {
  const [steamAccountId, setSteamAccountId] = useState("");
  const [plan, setPlan] = useState<CapturePlan>("pro");
  const [activeUntil, setActiveUntil] = useState("");
  const [error, setError] = useState<string | null>(null);

  const entitlements = useQuery({
    queryKey: ["admin", "entitlements"],
    queryFn: () => fetchEntitlements(token),
  });

  const stratzLeft = (stats?.caps["stratz"] ?? 0) - spentToday(stats, "stratz");
  // Budget-gated, never a silent no-op: the server answers 429 below the
  // floor, so offering the button there would promise a refusal.
  const belowFloor =
    stats !== undefined && stratzLeft <= INTERACTIVE_CALL_FLOOR;
  const captureBlocked = runActive || belowFloor;
  const blockedReason = runActive
    ? "Прогін уже йде — захоплення й інжест ділять одну квоту."
    : belowFloor
      ? `Лишилось ${stratzLeft} викликів STRATZ, а ${INTERACTIVE_CALL_FLOOR} тримаємо для живого трафіку.`
      : null;

  const act = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
      await entitlements.refetch();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  };

  const capture = async (body: CaptureStart) => {
    await act(() => startCapture(token, body));
    onStarted();
  };

  return (
    <section aria-label="Захоплення playback" className="flex flex-col gap-3">
      <SectionHeading>Захоплення playback</SectionHeading>

      {entitlements.isLoading && (
        <p role="status" aria-live="polite" className="text-slate-400">
          Читаю підписки…
        </p>
      )}
      {entitlements.isError && (
        <p role="alert" className="text-sm text-rose-300">
          {(entitlements.error as Error).message}
        </p>
      )}

      {entitlements.isSuccess && (
        <>
          <p className="text-sm text-slate-300">
            Надано {entitlements.data.capacity.granted} з{" "}
            {entitlements.data.capacity.max}. Стеля рахується з денного капу
            викликів — більше можна лише піднявши кап, не обійшовши формулу.
          </p>

          {entitlements.data.entitlements.length === 0 ? (
            <p className="text-sm text-slate-400">Підписок ще немає.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {entitlements.data.entitlements.map((row) => (
                <li key={row.steamAccountId}>
                  <Card padding="md">
                    <div className="flex flex-wrap items-center gap-2">
                      <Chip tone={row.entitled ? "positive" : "neutral"}>
                        {row.plan}
                      </Chip>
                      <span className="font-medium text-slate-200">
                        {row.steamAccountId}
                      </span>
                      <span className="text-xs text-slate-500">
                        до {new Date(row.activeUntil).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-slate-300">
                      покриття {coverageLabel(row.coverage)} · останній прогін{" "}
                      {row.lastCaptureAt === null
                        ? "ніколи"
                        : new Date(row.lastCaptureAt).toLocaleString()}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        disabled={captureBlocked}
                        onClick={() =>
                          void capture({ steamAccountId: row.steamAccountId })
                        }
                      >
                        Захопити зараз
                      </Button>
                      <Button
                        variant="quiet"
                        onClick={() =>
                          void act(() =>
                            revokeEntitlement(token, row.steamAccountId),
                          )
                        }
                      >
                        Відкликати
                      </Button>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          steam32
          <input
            value={steamAccountId}
            onChange={(event) => setSteamAccountId(event.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          план
          <select
            value={plan}
            onChange={(event) => setPlan(event.target.value as CapturePlan)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
          >
            <option value="pro">pro</option>
            <option value="team">team</option>
            <option value="comp">comp</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          активний до
          <input
            type="date"
            value={activeUntil}
            onChange={(event) => setActiveUntil(event.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
          />
        </label>
        <Button
          variant="primary"
          disabled={steamAccountId === "" || activeUntil === ""}
          onClick={() =>
            void act(() =>
              grantEntitlement(token, Number(steamAccountId), {
                plan,
                activeUntil: new Date(activeUntil).toISOString(),
              }),
            )
          }
        >
          Надати
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          disabled={captureBlocked}
          onClick={() => void capture({ all: true })}
        >
          Захопити всіх
        </Button>
        <Button
          variant="quiet"
          disabled={captureBlocked}
          onClick={() => void capture({ cohort: "high-mmr" })}
        >
          Еталон (high-mmr)
        </Button>
      </div>
      {blockedReason !== null && (
        <p className="text-xs text-slate-500">{blockedReason}</p>
      )}

      {stats !== undefined && (
        <Card padding="md">
          <ul className="flex flex-col gap-1 text-sm text-slate-300">
            {Object.entries(stats.caps).map(([vendor, cap]) => (
              <li key={vendor}>
                {vendor}: {spentToday(stats, vendor)} / {cap} за сьогодні
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-500">
            Останні {INTERACTIVE_CALL_FLOOR} викликів STRATZ зарезервовані під
            живий трафік — масовий прогін до них не дотягується.
          </p>
        </Card>
      )}

      {error !== null && (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      )}
    </section>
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
          НЕпідтверджена — читати можна, видалити не можна (це лише через `pnpm
          gdpr:delete` з подвійним підтвердженням).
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

      <CapturePanel
        token={token}
        stats={stats.data}
        runActive={active}
        onStarted={() => void runs.refetch()}
      />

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
