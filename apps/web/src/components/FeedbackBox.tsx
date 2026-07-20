import { useId, useState } from "react";

import { sendFeedback } from "../api";
import { useLocale, useUiStrings } from "../i18n";

type Status = "idle" | "sending" | "sent" | "error";

/**
 * Closed-beta feedback (SPEC-0008). On success the box clears and thanks the
 * tester; on any failure the text stays in the box — nothing typed is lost.
 */
export function FeedbackBox({ steamAccountId }: { steamAccountId: number }) {
  const t = useUiStrings();
  const { locale } = useLocale();
  const fieldId = useId();
  const [text, setText] = useState("");
  const [status, setStatus] = useState<Status>("idle");

  const submit = async () => {
    if (text.trim().length === 0) return;
    setStatus("sending");
    try {
      await sendFeedback(steamAccountId, text.trim(), locale);
      setText("");
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  };

  return (
    <section
      aria-label={t.feedbackHeading}
      className="flex flex-col gap-3 border-t border-slate-800 pt-6"
    >
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        <label htmlFor={fieldId}>{t.feedbackHeading}</label>
      </h2>
      <textarea
        id={fieldId}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          if (status === "sent" || status === "error") setStatus("idle");
        }}
        placeholder={t.feedbackPlaceholder}
        maxLength={2000}
        rows={3}
        className="rounded-lg border border-slate-700 bg-slate-900 p-3 text-sm text-slate-100 placeholder:text-slate-500"
      />
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => void submit()}
          disabled={status === "sending" || text.trim().length === 0}
          className="rounded-lg bg-slate-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {status === "sending" ? t.feedbackSending : t.feedbackSend}
        </button>
        {status === "sent" && (
          <p role="status" className="text-sm text-emerald-400">
            {t.feedbackThanks}
          </p>
        )}
        {status === "error" && (
          <p role="alert" className="text-sm text-rose-300">
            {t.feedbackError}
          </p>
        )}
      </div>
    </section>
  );
}
