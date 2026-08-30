import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useReportLayout } from "./useReportLayout";

/**
 * A stateful mock `MediaQueryList`: `matches` starts at whatever the caller
 * passes, and `fire()` flips it and notifies every registered listener —
 * the shape `useSyncExternalStore`'s `subscribe` needs to prove a genuine
 * re-render on a state change, not only a value read on mount.
 */
function mockMatchMedia(initialMatches: boolean) {
  const listeners = new Set<() => void>();
  const mql = {
    matches: initialMatches,
    media: "(min-width: 640px)",
    addEventListener: vi.fn((_event: string, callback: () => void) => {
      listeners.add(callback);
    }),
    removeEventListener: vi.fn((_event: string, callback: () => void) => {
      listeners.delete(callback);
    }),
  };
  window.matchMedia = vi.fn(() => mql) as unknown as typeof window.matchMedia;
  return {
    mql,
    fire(matches: boolean) {
      mql.matches = matches;
      listeners.forEach((callback) => callback());
    },
  };
}

const originalMatchMedia = window.matchMedia;

afterEach(() => {
  // jsdom does not implement `matchMedia` at all, so the original value is
  // `undefined` here — restoring it puts every OTHER test file's assumption
  // (a first-paint environment with no `matchMedia`) back exactly as it was.
  window.matchMedia = originalMatchMedia;
});

describe("useReportLayout (SPEC-0083 § Mobile contract)", () => {
  it('resolves to "wide" when the boundary query matches (>= 640px)', () => {
    mockMatchMedia(true);
    const { result } = renderHook(() => useReportLayout());
    expect(result.current).toBe("wide");
  });

  it("queries the exact inclusive-above boundary — 640px via min-width, not a narrower or exclusive value", () => {
    // A CSS `min-width` media query already matches AT the stated width — a
    // browser evaluates `(min-width: 640px)` as true at exactly 640px. So
    // pinning THIS query string is what pins "640px resolves to wide": a
    // later edit to 641px, or a switch to `max-width`, changes this
    // assertion rather than silently changing behaviour at the boundary.
    mockMatchMedia(true);
    renderHook(() => useReportLayout());
    expect(window.matchMedia).toHaveBeenCalledWith("(min-width: 640px)");
  });

  it('resolves to "phone" when the boundary query does not match (< 640px)', () => {
    mockMatchMedia(false);
    const { result } = renderHook(() => useReportLayout());
    expect(result.current).toBe("phone");
  });

  it('resolves to "wide" without throwing when window.matchMedia is undefined — the pre-measurement/jsdom case', () => {
    window.matchMedia = undefined as unknown as typeof window.matchMedia;
    expect(() => renderHook(() => useReportLayout())).not.toThrow();
    const { result } = renderHook(() => useReportLayout());
    expect(result.current).toBe("wide");
  });

  it("reacts to a change in the media query's match state without a remount", () => {
    const { fire } = mockMatchMedia(false);
    const { result } = renderHook(() => useReportLayout());
    expect(result.current).toBe("phone");
    act(() => {
      fire(true);
    });
    expect(result.current).toBe("wide");
  });

  it("subscribes on mount and unsubscribes on unmount, leaving no listener behind", () => {
    const { mql } = mockMatchMedia(true);
    const { unmount } = renderHook(() => useReportLayout());
    expect(mql.addEventListener).toHaveBeenCalledWith(
      "change",
      expect.any(Function),
    );
    expect(mql.removeEventListener).not.toHaveBeenCalled();
    unmount();
    expect(mql.removeEventListener).toHaveBeenCalledWith(
      "change",
      expect.any(Function),
    );
  });
});
