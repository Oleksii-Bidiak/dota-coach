import { useCallback, useEffect, useRef, useState } from "react";

const STORAGE_KEY = "dotacoach.curriculum";

/**
 * Curriculum progress (SPEC-0016 §C): the ids of questions answered correctly
 * at least once. No account, no server, no event — the curriculum is the entry
 * funnel, and since SPEC-0014 made Steam sign-in the only way in, gating it
 * behind an account would put the funnel behind the thing it precedes.
 *
 * Nothing here throws. Storage can be absent (SSR), disabled (private mode) or
 * hold something we did not write; every one of those is EMPTY PROGRESS, never
 * an error the learner has to read. The same posture `currentSession()` takes
 * for a corrupt session blob.
 */
function readCorrectIds(): ReadonlySet<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return new Set();
    const parsed: unknown = JSON.parse(raw);
    const correct = (parsed as { correct?: unknown } | null)?.correct;
    if (!Array.isArray(correct)) return new Set();
    return new Set(
      correct.filter((id): id is string => typeof id === "string"),
    );
  } catch {
    return new Set();
  }
}

function writeCorrectIds(ids: ReadonlySet<string>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ correct: [...ids] }));
  } catch {
    // Storage full or disabled. The session keeps working from React state;
    // only persistence is lost, and that is not worth a banner.
  }
}

export interface CurriculumProgress {
  correctIds: ReadonlySet<string>;
  markCorrect: (questionId: string) => void;
}

export function useCurriculumProgress(): CurriculumProgress {
  const [correctIds, setCorrectIds] =
    useState<ReadonlySet<string>>(readCorrectIds);

  /**
   * Persisting happens here rather than inside the state updater. React
   * double-invokes updaters under StrictMode, and storage writes belong in an
   * effect — the write is idempotent today, but a reducer that reaches outside
   * itself is the shape that breaks the first time it stops being.
   *
   * The ref starts as the initial state, so the value we just READ from
   * storage is never written straight back on mount.
   */
  const persisted = useRef(correctIds);
  useEffect(() => {
    if (persisted.current === correctIds) return;
    persisted.current = correctIds;
    writeCorrectIds(correctIds);
  }, [correctIds]);

  const markCorrect = useCallback((questionId: string) => {
    setCorrectIds((previous) =>
      previous.has(questionId) ? previous : new Set(previous).add(questionId),
    );
  }, []);

  return { correctIds, markCorrect };
}
