import type { LlmCoach } from "@dotacoach/core";
import type { DotaClient } from "@dotacoach/dota-client";

import type { VendorCache } from "../cache/vendorCache";
import type { ReportStore } from "../reports/reportStore";

/**
 * What the services need from the outside world. One home for the dependency
 * shape so the service modules can reference each other's types without an
 * import cycle.
 */
export interface ReportDeps {
  dotaClient: DotaClient;
  cache: VendorCache;
  /** Served reports are user data and are persisted (SPEC-0006). */
  reports: ReportStore;
  /** Absent = template narrative only (LLM_PROVIDER=none). */
  llm?: LlmCoach;
  /** For degradation warnings; fastify's request.log fits. */
  warn?: (message: string) => void;
}
