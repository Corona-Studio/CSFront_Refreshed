/** @vitest-environment jsdom */
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useServerTableState } from "@/hooks/useServerTableState";

describe("useServerTableState", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it("initializes with sensible defaults and exposes pagination & queryParams", () => {
        const { result } = renderHook(() => useServerTableState());

        expect(result.current.page).toBe(1);
        expect(result.current.pageSize).toBe(20);
        expect(result.current.pagination).toEqual({ current: 1, pageSize: 20 });
        expect(result.current.searchInput).toBe("");
        expect(result.current.search).toBe("");
        expect(result.current.queryParams).toEqual({ search: "", page: 1, pageSize: 20 });
    });

    it("debounces trimmed search and resets page to 1 when search commits", () => {
        const { result } = renderHook(() => useServerTableState({ debounceMs: 350 }));

        act(() => {
            result.current.onPageChange({ current: 3, pageSize: 50 });
        });
        expect(result.current.page).toBe(3);
        expect(result.current.pageSize).toBe(50);

        act(() => {
            result.current.setSearchInput("  alice  ");
        });
        // Before debounce fires, search and page stay aligned so no bogus intermediate query fires.
        expect(result.current.searchInput).toBe("  alice  ");
        expect(result.current.search).toBe("");
        expect(result.current.page).toBe(3);

        act(() => {
            vi.advanceTimersByTime(350);
        });
        expect(result.current.search).toBe("alice");
        expect(result.current.page).toBe(1);
        expect(result.current.pageSize).toBe(50);
        expect(result.current.queryParams).toEqual({ search: "alice", page: 1, pageSize: 50 });
    });

    it("does not reset page for whitespace-only edits and keeps page at 1 when clearing search back to empty", () => {
        const { result } = renderHook(() => useServerTableState({ debounceMs: 200 }));

        act(() => {
            result.current.setPage(4);
        });
        expect(result.current.page).toBe(4);

        act(() => {
            result.current.setSearchInput("alice");
        });
        act(() => {
            vi.advanceTimersByTime(200);
        });
        expect(result.current.page).toBe(1);
        expect(result.current.search).toBe("alice");

        act(() => {
            result.current.setPage(2);
            result.current.setSearchInput("  alice  ");
        });
        act(() => {
            vi.advanceTimersByTime(200);
        });
        expect(result.current.page).toBe(2);

        act(() => {
            result.current.setSearchInput("");
        });
        act(() => {
            vi.advanceTimersByTime(200);
        });
        expect(result.current.search).toBe("");
        expect(result.current.page).toBe(1);
    });

    it("supports setPageSize, clamping invalid pages, and resetPagination", () => {
        const { result } = renderHook(() => useServerTableState({ initialPage: 1, initialPageSize: 15 }));

        act(() => {
            result.current.setPage(5);
        });
        expect(result.current.page).toBe(5);

        act(() => {
            result.current.setPageSize(30);
        });
        expect(result.current.pagination).toEqual({ current: 1, pageSize: 30 });

        act(() => {
            result.current.setPage(0);
        });
        expect(result.current.page).toBe(1);

        act(() => {
            result.current.resetPagination();
        });
        expect(result.current.pagination).toEqual({ current: 1, pageSize: 15 });
    });
});
