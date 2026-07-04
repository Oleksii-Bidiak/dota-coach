import type { FastifyReply } from "fastify";
import type { z } from "zod";

/**
 * Validates a request part at the boundary (rule: .claude/rules/api.md).
 * On failure sends the uniform 400 envelope and returns undefined — the
 * handler then just returns the reply.
 */
export function parseOr400<Schema extends z.ZodType>(
  schema: Schema,
  data: unknown,
  reply: FastifyReply,
): z.infer<Schema> | undefined {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  void reply.status(400).send({
    error: {
      code: "VALIDATION",
      message: "Invalid request",
      details: result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    },
  });
  return undefined;
}
