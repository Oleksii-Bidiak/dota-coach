import type { LlmCoach, NarrativeRequest } from "@dotacoach/core";
import { z } from "zod";

import { buildNarrativeMessages, type ChatMessage } from "./prompt";

/**
 * Typed LLM failure. Callers degrade to the template narrative — this error
 * must never surface to a client or fail a report.
 */
export class LlmError extends Error {
  constructor(
    readonly code: "UNAVAILABLE" | "TIMEOUT" | "BAD_RESPONSE",
    message: string,
  ) {
    super(message);
    this.name = "LlmError";
  }
}

export interface LocalLlmConfig {
  /** OpenAI-compatible base URL, e.g. LM Studio http://127.0.0.1:1234/v1 or Ollama http://127.0.0.1:11434/v1. */
  baseUrl: string;
  model: string;
  timeoutMs: number;
  /** Injectable for tests. */
  fetchImpl?: typeof fetch;
}

/** The narrow slice of an OpenAI-compatible chat response we depend on. */
const chatResponseSchema = z.object({
  choices: z
    .array(z.object({ message: z.object({ content: z.string() }) }))
    .min(1),
});

/**
 * One raw completion against the local OpenAI-compatible server. Exported so
 * the eval judge reuses the SAME transport the product uses (parity rule).
 */
export async function chatComplete(
  config: LocalLlmConfig,
  messages: ChatMessage[],
): Promise<string> {
  const fetchImpl = config.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: config.model,
        messages,
        // Phrasing, not creativity — keep it close to the findings.
        temperature: 0.3,
        max_tokens: 500,
        stream: false,
      }),
      signal: AbortSignal.timeout(config.timeoutMs),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new LlmError(
        "TIMEOUT",
        `Local LLM did not answer within ${config.timeoutMs}ms`,
      );
    }
    throw new LlmError(
      "UNAVAILABLE",
      `Local LLM unreachable at ${config.baseUrl}: ${(error as Error).message}`,
    );
  }
  if (!response.ok) {
    throw new LlmError(
      "UNAVAILABLE",
      `Local LLM answered ${response.status} — is model "${config.model}" loaded?`,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new LlmError(
      "BAD_RESPONSE",
      "Local LLM answered 200 with a non-JSON body",
    );
  }
  const parsed = chatResponseSchema.safeParse(payload);
  const content = parsed.success
    ? parsed.data.choices[0]?.message.content
    : undefined;
  if (content === undefined) {
    throw new LlmError(
      "BAD_RESPONSE",
      "Local LLM response did not match the OpenAI chat-completions shape",
    );
  }
  return content;
}

/** Local adapter for the LlmCoach port (ADR-0002) — LM Studio/Ollama via env. */
export function createLocalLlmCoach(config: LocalLlmConfig): LlmCoach {
  return {
    phraseNarrative: (request: NarrativeRequest) =>
      chatComplete(config, buildNarrativeMessages(request)),
  };
}
