import type { Report } from "@dotacoach/core";

/**
 * The frozen report the design mockups are drawn from — match 8865035960, the
 * founder's own game, the one case in the golden set that carries a coaching
 * insight next to observations.
 *
 * **Every figure here is a transcription of a real tool output**, not an
 * invention: `pnpm --filter @dotacoach/eval exec tsx dumpCase.ts 8865035960`,
 * the same dump seeded into the Claude Design project as
 * `data/report-8865035960.txt`. Regenerate with that command if it ever needs
 * refreshing; do not hand-edit a number here.
 *
 * This file is reachable ONLY from the `#/design` preview, which exists only in
 * a dev build (`import.meta.env.DEV`). `design/route.test.ts` fails if that
 * gate is removed — a mockup number reaching a user is exactly the failure the
 * no-invented-numbers rule exists to prevent, and a preview route is the most
 * plausible way it would happen.
 */
export const FROZEN_REPORT: Report = {
  matchId: 8865035960,
  role: "pos2",
  bracket: "archon",
  locale: "uk",
  narrativeSource: "template",
  narrative:
    "Ти грав на перемогу до кінця — 4 вбивства і 19 асистів за 52:16. " +
    "Головне спостереження: ти програв лінію по крипах. 23 cs@10 проти 55 " +
    "у Snapfire — твого опонента по лінії. Наступна гра: Щонайбільше " +
    "6 смертей до 35:00 наступної гри.",
  insights: [
    {
      id: "macro.persistence",
      phase: "macro",
      severity: "strength",
      kind: "observation",
      title: "Ти грав на перемогу до кінця",
      evidence: "4 вбивства і 19 асистів за 52:16.",
      timestamps: [],
    },
    {
      id: "laning.lane-cs-diff",
      phase: "laning",
      severity: "major",
      kind: "observation",
      title: "Ти програв лінію по крипах",
      evidence: "23 cs@10 проти 55 у Snapfire — твого опонента по лінії.",
      metric: { value: 23, benchmark: 55, unit: "cs@10" },
      timestamps: [600],
    },
    {
      id: "macro.deaths",
      phase: "macro",
      severity: "major",
      kind: "coaching",
      title: "Смерті годували темп ворога",
      evidence:
        "9 смертей до 35:00 проти ~6 у середньому для archon на цьому " +
        "герої (14 за всю гру).",
      metric: { value: 9, benchmark: 6, unit: "смертей до 35:00" },
      lesson: {
        why:
          "До 35:00 гравці Legend+Ancient у середньому мають 5.5 смертей на " +
          "цьому герої (n=1746) проти 5.8 у твоїй парі Crusader+Archon " +
          "(n=1418) — у тебе 9.",
        action:
          "Щонайбільше 5 смертей до 35:00 наступної гри — середнє " +
          "Legend+Ancient на цьому герої.",
        source: "bracket-comparison",
      },
      timestamps: [2100],
    },
    {
      id: "laning.last-hits",
      phase: "laning",
      severity: "major",
      kind: "observation",
      title: "Економіка лайнінгу відстала",
      evidence:
        "23 cs@10 проти ~40 у пулі Crusader+Archon pos2 на цьому герої " +
        "(n=1829, -42%).",
      metric: { value: 23, benchmark: 40, unit: "cs@10" },
      timestamps: [600],
    },
    {
      id: "laning.deaths",
      phase: "laning",
      severity: "minor",
      kind: "observation",
      title: "Ранні смерті коштували темпу на лінії",
      evidence:
        "2 смерті до 10:00 (о 5:24, 7:07). Вбивали: Snapfire, Disruptor.",
      timestamps: [324, 427],
    },
    {
      id: "mid.farm-flatline",
      phase: "mid",
      severity: "minor",
      kind: "observation",
      title: "Фарм провалився на відрізку",
      evidence:
        "11:00–15:00: 5 ластхітів проти ~20 у твоєму брекеті за ті самі " +
        "хвилини — смерті на 12:42, 13:38.",
      timestamps: [762, 818],
    },
    {
      id: "macro.kill-participation",
      phase: "macro",
      severity: "minor",
      kind: "observation",
      title: "Карта рухалася без тебе",
      evidence: "Участь у 23 з 50 вбивств команди (46%).",
      metric: { value: 46, benchmark: 60, unit: "%" },
      timestamps: [],
    },
  ],
  focus: {
    text: "Щонайбільше 6 смертей до 35:00 наступної гри.",
    metricId: "deaths",
    comparator: "<=",
    target: 6,
    insightId: "macro.deaths",
  },
};

/**
 * The timeline the design's direction 1c draws. Each entry is a moment that
 * ALREADY exists in an insight's `timestamps` above — the timeline is a
 * different lens on the same findings, never a second set of facts.
 */
export interface TimelineMoment {
  seconds: number;
  clock: string;
  title: string;
  detail: string;
  tone: "negative" | "attention" | "neutral";
  insightId: string;
}

export const FROZEN_TIMELINE: TimelineMoment[] = [
  {
    seconds: 324,
    clock: "05:24",
    title: "Смерть від Snapfire",
    detail: "одна з двох до 10:00",
    tone: "attention",
    insightId: "laning.deaths",
  },
  {
    seconds: 427,
    clock: "07:07",
    title: "Смерть від Disruptor",
    detail: "друга до 10:00 — темп на лінії втрачено",
    tone: "attention",
    insightId: "laning.deaths",
  },
  {
    seconds: 600,
    clock: "10:00",
    title: "Лінія закінчилась із 23 cs",
    detail: "проти 55 у опонента, ~40 у брекеті",
    tone: "negative",
    insightId: "laning.lane-cs-diff",
  },
  {
    seconds: 762,
    clock: "12:42",
    title: "Смерть у мідгеймі",
    detail: "початок провалу 11:00–15:00",
    tone: "negative",
    insightId: "mid.farm-flatline",
  },
  {
    seconds: 818,
    clock: "13:38",
    title: "Смерть у мідгеймі",
    detail: "5 ластхітів за відрізок проти ~20 у брекеті",
    tone: "negative",
    insightId: "mid.farm-flatline",
  },
  {
    seconds: 2100,
    clock: "35:00",
    title: "9 смертей на позначці 35:00",
    detail: "проти ~6 у середньому для archon на цьому герої",
    tone: "negative",
    insightId: "macro.deaths",
  },
  {
    seconds: 3136,
    clock: "52:16",
    title: "Поразка",
    detail: "4/14/19 — ти грав на перемогу до кінця",
    tone: "neutral",
    insightId: "macro.persistence",
  },
];
