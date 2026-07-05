import { describe, expect, it, vi } from "vitest";

import { chatComplete, LlmError, type LocalLlmConfig } from "./localLlm";

const config = (fetchImpl: typeof fetch): LocalLlmConfig => ({
  baseUrl: "http://127.0.0.1:1234/v1",
  model: "test-model",
  timeoutMs: 1000,
  fetchImpl,
});

const messages = [{ role: "user" as const, content: "hi" }];

describe("chatComplete", () => {
  it("returns the first choice's content", async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ choices: [{ message: { content: "narrative" } }] }),
        ),
    ) as unknown as typeof fetch;
    await expect(chatComplete(config(fetchImpl), messages)).resolves.toBe(
      "narrative",
    );
    const call = (fetchImpl as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      { body: string },
    ];
    expect(call[0]).toBe("http://127.0.0.1:1234/v1/chat/completions");
    expect(JSON.parse(call[1].body).model).toBe("test-model");
  });

  it("maps a non-200 answer to a typed UNAVAILABLE error", async () => {
    const fetchImpl = vi.fn(
      async () => new Response("model not loaded", { status: 404 }),
    ) as unknown as typeof fetch;
    await expect(chatComplete(config(fetchImpl), messages)).rejects.toThrow(
      LlmError,
    );
    await expect(
      chatComplete(config(fetchImpl), messages),
    ).rejects.toMatchObject({ code: "UNAVAILABLE" });
  });

  it("maps a shape drift to a typed BAD_RESPONSE error", async () => {
    const fetchImpl = vi.fn(
      async () => new Response(JSON.stringify({ unexpected: true })),
    ) as unknown as typeof fetch;
    await expect(
      chatComplete(config(fetchImpl), messages),
    ).rejects.toMatchObject({ code: "BAD_RESPONSE" });
  });

  it("maps a refused connection to UNAVAILABLE, never a raw fetch error", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    await expect(
      chatComplete(config(fetchImpl), messages),
    ).rejects.toMatchObject({ code: "UNAVAILABLE" });
  });
});
