/** @vitest-environment jsdom */
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useDebouncedValue } from "@/hooks/useDebouncedValue";

describe("useDebouncedValue", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it("returns the initial value immediately and delays subsequent updates", () => {
        const { result, rerender } = renderHook(({ value, delay }) => useDebouncedValue(value, delay), {
            initialProps: { value: "initial", delay: 350 }
        });

        expect(result.current).toBe("initial");

        rerender({ value: "updated", delay: 350 });
        expect(result.current).toBe("initial");

        act(() => {
            vi.advanceTimersByTime(349);
        });
        expect(result.current).toBe("initial");

        act(() => {
            vi.advanceTimersByTime(1);
        });
        expect(result.current).toBe("updated");
    });

    it("cancels pending timers on rapid changes and emits only the latest value", () => {
        const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 200), {
            initialProps: { value: "a" }
        });

        rerender({ value: "ab" });
        act(() => {
            vi.advanceTimersByTime(150);
        });
        rerender({ value: "abc" });
        act(() => {
            vi.advanceTimersByTime(150);
        });
        expect(result.current).toBe("a");

        act(() => {
            vi.advanceTimersByTime(50);
        });
        expect(result.current).toBe("abc");
    });

    it("returns updates immediately when delayMs is zero or negative", () => {
        const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 0), {
            initialProps: { value: "first" }
        });

        rerender({ value: "second" });
        expect(result.current).toBe("second");
    });

    it("cleans up pending timers on unmount", () => {
        const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout");
        const { rerender, unmount } = renderHook(({ value }) => useDebouncedValue(value, 300), {
            initialProps: { value: "one" }
        });

        rerender({ value: "two" });
        unmount();
        expect(clearTimeoutSpy).toHaveBeenCalled();
    });
});
