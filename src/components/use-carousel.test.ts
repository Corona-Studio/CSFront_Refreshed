/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useCarousel } from "@/components/use-carousel";

let reducedMotion = false;

beforeEach(() => {
    reducedMotion = false;
    vi.useFakeTimers();
    vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({
            get matches() {
                return reducedMotion;
            }
        }))
    );
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe("useCarousel", () => {
    it("advances slides automatically without recreating the interval on every slide change", () => {
        const setIntervalSpy = vi.spyOn(window, "setInterval");
        const clearIntervalSpy = vi.spyOn(window, "clearInterval");

        const { result, unmount } = renderHook(() => useCarousel(3));
        expect(result.current.active).toBe(0);
        expect(setIntervalSpy).toHaveBeenCalledTimes(1);

        act(() => {
            vi.advanceTimersByTime(6000);
        });
        expect(result.current.active).toBe(1);
        expect(setIntervalSpy).toHaveBeenCalledTimes(1);
        expect(clearIntervalSpy).not.toHaveBeenCalled();

        act(() => {
            vi.advanceTimersByTime(6000);
        });
        expect(result.current.active).toBe(2);
        expect(setIntervalSpy).toHaveBeenCalledTimes(1);

        act(() => {
            vi.advanceTimersByTime(6000);
        });
        expect(result.current.active).toBe(0);
        expect(setIntervalSpy).toHaveBeenCalledTimes(1);
        expect(clearIntervalSpy).not.toHaveBeenCalled();

        unmount();
        expect(clearIntervalSpy).toHaveBeenCalledTimes(1);
    });

    it("resets the autoplay countdown when a slide is selected manually", () => {
        const { result } = renderHook(() => useCarousel(3));

        act(() => {
            vi.advanceTimersByTime(3000);
        });
        act(() => {
            result.current.select(2);
        });
        expect(result.current.active).toBe(2);

        act(() => {
            vi.advanceTimersByTime(5999);
        });
        expect(result.current.active).toBe(2);

        act(() => {
            vi.advanceTimersByTime(1);
        });
        expect(result.current.active).toBe(0);
    });

    it("pauses on hover, manual toggle, or reduced motion and switches aria-live", () => {
        const { result } = renderHook(() => useCarousel(3));
        expect(result.current.live).toBe("off");

        act(() => {
            result.current.hoverHandlers.onMouseEnter();
        });
        expect(result.current.live).toBe("polite");
        act(() => {
            vi.advanceTimersByTime(12000);
        });
        expect(result.current.active).toBe(0);

        act(() => {
            result.current.hoverHandlers.onMouseLeave();
        });
        expect(result.current.live).toBe("off");

        act(() => {
            result.current.togglePlayback();
        });
        expect(result.current.paused).toBe(true);
        expect(result.current.live).toBe("polite");
        act(() => {
            vi.advanceTimersByTime(12000);
        });
        expect(result.current.active).toBe(0);

        act(() => {
            result.current.togglePlayback();
        });
        reducedMotion = true;
        act(() => {
            vi.advanceTimersByTime(12000);
        });
        expect(result.current.active).toBe(0);
    });
});
