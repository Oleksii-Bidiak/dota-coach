import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderResult } from "@testing-library/react";
import type { ReactElement } from "react";

/**
 * Renders under the same provider `main.tsx` wraps the app in, so a test can
 * exercise real query states (loading → success → error) instead of only the
 * presentational shell.
 *
 * `retry: false` because a rejected query would otherwise back off and retry
 * before the test ever sees `isError`; `gcTime: 0` because a client is per
 * render here and cached data must not leak into the next test.
 */
export function renderWithProviders(ui: ReactElement): RenderResult {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}
