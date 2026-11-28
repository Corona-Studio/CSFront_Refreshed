/** @vitest-environment jsdom */
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useTick } from "@/hooks/useTick";

describe("useTick", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2026-11-28T10:00:00Z"));
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it("starts at 0 for hydration safety, populates on mount, and ticks on interval", () => {
        const { result } = renderHook(() => useTick(1000));

        expect(result.current).toBe(0);

        act(() => {
            vi.advanceTimersByTime(0);
        });
        const initialNow = Date.parse("2026-11-28T10:00:00Z");
        expect(result.current).toBe(initialNow);

        act(() => {
            vi.advanceTimersByTime(1000);
        });
        expect(result.current).toBe(initialNow + 1000);

        act(() => {
            vi.advanceTimersByTime(2000);
        });
        expect(result.current).toBe(initialNow + 3000);
    });

    it("does not schedule timers when disabled or when intervalMs <= 0", () => {
        const { result: disabledResult } = renderHook(() => useTick(1000, false));
        const { result: invalidResult } = renderHook(() => useTick(0, true));

        act(() => {
            vi.advanceTimersByTime(5000);
        });

        expect(disabledResult.current).toBe(0);
        expect(invalidResult.current).toBe(0);
    });

    it("pauses when enabled toggles to false and cleans up timers on unmount", () => {
        const { result, rerender, unmount } = renderHook(({ enabled }) => useTick(1000, enabled), {
            initialProps: { enabled: true }
        });

        act(() => {
            vi.advanceTimersByTime(1000);
        });
        const pausedAt = result.current;
        expect(pausedAt).toBeGreaterThan(0);

        rerender({ enabled: false });
        act(() => {
            vi.advanceTimersByTime(5000);
        });
        expect(result.current).toBe(pausedAt);

        const clearIntervalSpy = vi.spyOn(globalThis, "clearInterval");
        rerender({ enabled: true });
        unmount();
        expect(clearIntervalSpy).toHaveBeenCalled();
    });
});
