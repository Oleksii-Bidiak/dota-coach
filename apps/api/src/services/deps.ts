import type { LlmCoach } from "@dotacoach/core";
import type { DotaClient } from "@dotacoach/dota-client";

import type { VendorCache } from "../cache/vendorCache";
import type { PlaybackStore } from "../corpus/playbackStore";
import type { FocusStore } from "../focuses/focusStore";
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
  /** Goals the player chose (SPEC-0017). Absent = only report focuses are tracked. */
  focuses?: FocusStore;
  /** Absent = template narrative only (LLM_PROVIDER=none). */
  llm?: LlmCoach;
  /**
   * Captured tier-3 playback rows (SPEC-0026/0028). Read-only for reports:
   * a missing row silences the tier-3 detectors, it never triggers a fetch.
   */
  playback?: PlaybackStore;
  /** For degradation warnings; fastify's request.log fits. */
  warn?: (message: string) => void;
}
