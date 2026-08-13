import { Button, SectionHeading } from "@dotacoach/ui";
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
      className="flex flex-col gap-3 border-t border-hairline pt-6"
    >
      <SectionHeading>
        <label htmlFor={fieldId}>{t.feedbackHeading}</label>
      </SectionHeading>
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
        className="border border-hairline-hi bg-panel p-3 text-sm text-hi placeholder:text-dim"
      />
      <div className="flex items-center gap-3">
        <Button
          onClick={() => void submit()}
          disabled={status === "sending" || text.trim().length === 0}
          className="text-sm"
        >
          {status === "sending" ? t.feedbackSending : t.feedbackSend}
        </Button>
        {status === "sent" && (
          <p role="status" className="text-sm text-positive">
            {t.feedbackThanks}
          </p>
        )}
        {status === "error" && (
          <p role="alert" className="text-sm text-negative">
            {t.feedbackError}
          </p>
        )}
      </div>
    </section>
  );
}
