/** @vitest-environment jsdom */
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useClipboardCopy } from "@/hooks/useClipboardCopy";

describe("useClipboardCopy", () => {
    const writeText = vi.fn<(value: string) => Promise<void>>();

    beforeEach(() => {
        vi.useFakeTimers();
        writeText.mockReset().mockResolvedValue(undefined);
        Object.defineProperty(navigator, "clipboard", {
            configurable: true,
            value: { writeText }
        });
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it("copies text, invokes onSuccess, and resets copied flag after resetDelayMs", async () => {
        const onSuccess = vi.fn();
        const { result } = renderHook(() => useClipboardCopy({ resetDelayMs: 1500, onSuccess }));

        let succeeded = false;
        await act(async () => {
            succeeded = await result.current.copy("hello-world");
        });

        expect(succeeded).toBe(true);
        expect(writeText).toHaveBeenCalledWith("hello-world");
        expect(onSuccess).toHaveBeenCalledWith("hello-world");
        expect(result.current.copied).toBe(true);
        expect(result.current.error).toBeNull();

        act(() => {
            vi.advanceTimersByTime(1500);
        });
        expect(result.current.copied).toBe(false);
    });

    it("catches clipboard errors, invokes onError, and returns false", async () => {
        const failure = new Error("Permission denied");
        const onError = vi.fn();
        writeText.mockRejectedValueOnce(failure);

        const { result } = renderHook(() => useClipboardCopy({ onError }));

        let succeeded = true;
        await act(async () => {
            succeeded = await result.current.copy("secret");
        });

        expect(succeeded).toBe(false);
        expect(result.current.copied).toBe(false);
        expect(result.current.error).toBe(failure);
        expect(onError).toHaveBeenCalledWith(failure, "secret");
    });

    it("handles missing navigator.clipboard safely without throwing", async () => {
        Object.defineProperty(navigator, "clipboard", {
            configurable: true,
            value: undefined
        });

        const { result } = renderHook(() => useClipboardCopy());

        let succeeded = true;
        await act(async () => {
            succeeded = await result.current.copy("fallback-check");
        });

        expect(succeeded).toBe(false);
        expect(result.current.copied).toBe(false);
        expect(result.current.error?.message).toBe("Clipboard API is not available");
    });

    it("resets copied and error state via reset()", async () => {
        const { result } = renderHook(() => useClipboardCopy({ resetDelayMs: 0 }));

        await act(async () => {
            await result.current.copy("keep");
        });
        expect(result.current.copied).toBe(true);

        act(() => {
            result.current.reset();
        });
        expect(result.current.copied).toBe(false);
        expect(result.current.error).toBeNull();
    });
});
