"use client";
import { useCallback, useMemo, useState } from "react";

import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { PagedQueryParams } from "@/requests/queryKeys";

export interface UseServerTableStateOptions {
    initialPage?: number;
    initialPageSize?: number;
    initialSearch?: string;
    debounceMs?: number;
}

export interface TablePaginationState {
    current: number;
    pageSize: number;
}

export interface UseServerTableStateResult {
    page: number;
    pageSize: number;
    pagination: TablePaginationState;
    searchInput: string;
    search: string;
    queryParams: PagedQueryParams;
    setSearchInput: (value: string) => void;
    setPage: (page: number) => void;
    setPageSize: (pageSize: number) => void;
    onPageChange: (next: TablePaginationState) => void;
    resetPagination: () => void;
}

export function useServerTableState(options: UseServerTableStateOptions = {}): UseServerTableStateResult {
    const { initialPage = 1, initialPageSize = 20, initialSearch = "", debounceMs = 350 } = options;

    const [searchInput, setSearchInput] = useState(initialSearch);
    const search = useDebouncedValue(searchInput.trim(), debounceMs);
    const [prevSearch, setPrevSearch] = useState(search);
    const [pagination, setPagination] = useState<TablePaginationState>({
        current: initialPage,
        pageSize: initialPageSize
    });

    if (prevSearch !== search) {
        setPrevSearch(search);
        setPagination((prev) => (prev.current === 1 ? prev : { ...prev, current: 1 }));
    }

    const setPage = useCallback((page: number) => {
        setPagination((prev) => ({ ...prev, current: Math.max(1, page) }));
    }, []);

    const setPageSize = useCallback((pageSize: number) => {
        setPagination({ current: 1, pageSize: Math.max(1, pageSize) });
    }, []);

    const onPageChange = useCallback((next: TablePaginationState) => {
        setPagination({
            current: Math.max(1, next.current),
            pageSize: Math.max(1, next.pageSize)
        });
    }, []);

    const resetPagination = useCallback(() => {
        setPagination({ current: initialPage, pageSize: initialPageSize });
    }, [initialPage, initialPageSize]);

    const { current: page, pageSize } = pagination;
    const queryParams = useMemo<PagedQueryParams>(
        () => ({
            search,
            page,
            pageSize
        }),
        [search, page, pageSize]
    );

    return {
        page,
        pageSize,
        pagination,
        searchInput,
        search,
        queryParams,
        setSearchInput,
        setPage,
        setPageSize,
        onPageChange,
        resetPagination
    };
}
