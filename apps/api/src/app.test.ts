import { describe, expect, it } from "vitest";

import { buildApp } from "./app";

describe("api app", () => {
  it("GET /api/health returns ok", async () => {
    const app = buildApp();
    const response = await app.inject({ method: "GET", url: "/api/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok" });
  });

  it("unknown routes return the uniform error envelope", async () => {
    const app = buildApp();
    const response = await app.inject({ method: "GET", url: "/api/nope" });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: {
        code: "NOT_FOUND",
        message: expect.stringContaining("/api/nope"),
      },
    });
  });
});
