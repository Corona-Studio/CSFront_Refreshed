"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button, Select } from "@/components/marathon/controls";
import { Loading } from "@/components/marathon/layout";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import "@/i18n";
import { cn, toPlainText } from "@/lib/utils";

import styles from "@/components/marathon/data-table.module.css";

export interface DataTableColumn<T> {
    colKey: string;
    title?: ReactNode;
    width?: number | string;
    align?: "left" | "center" | "right";
    cell?: ((context: { row: T; rowIndex: number }) => ReactNode) | string;
    sorter?: (left: T, right: T) => number;
    // Legacy TDesign compatibility props; slated for Stage 2C removal.
    fixed?: string;
    ellipsis?: boolean;
}
export interface Pagination {
    current: number;
    pageSize: number;
    total: number;
    pageSizeOptions?: number[];
    showPageSize?: boolean;
    // Legacy TDesign compatibility prop; slated for Stage 2C removal.
    showJumper?: boolean;
    onChange: (page: { current: number; pageSize: number }) => void;
}
export interface DataTableProps<T> {
    data: T[];
    columns: DataTableColumn<T>[];
    rowKey: keyof T | string;
    loading?: boolean;
    empty?: ReactNode;
    pagination?: Pagination;
    paginationMode?: "client" | "server";
    className?: string;
    tableLayout?: "fixed" | "auto";
    // Legacy TDesign compatibility props; slated for Stage 2C removal.
    hover?: boolean;
    stripe?: boolean;
    bordered?: boolean;
}

function getRowField(row: unknown, key: string): unknown {
    if (typeof row !== "object" || row === null) return undefined;
    const value: unknown = Reflect.get(row, key);
    return value;
}

export function DataTable<T>({
    data,
    columns,
    rowKey,
    loading,
    empty,
    pagination,
    paginationMode,
    className,
    tableLayout
}: DataTableProps<T>) {
    const { t } = useTranslation();
    const [sort, setSort] = useState<{ key: string; direction: 1 | -1 }>();
    const sorter = columns.find((col) => col.colKey === sort?.key)?.sorter;
    const sorted = sorter && sort ? [...data].sort((a, b) => sort.direction * sorter(a, b)) : data;
    const pages = pagination ? Math.max(1, Math.ceil(pagination.total / pagination.pageSize)) : 1;
    const current = pagination ? Math.min(pagination.current, pages) : 1;
    // Explicit paginationMode avoids relying on the data.length === total heuristic for server pages.
    const shouldSlice =
        pagination != null &&
        (paginationMode === "client" || (paginationMode === undefined && data.length === pagination.total));
    const rows = shouldSlice
        ? sorted.slice((current - 1) * pagination.pageSize, current * pagination.pageSize)
        : sorted;
    return (
        <div className={cn("min-w-0", className)} aria-busy={loading}>
            <Table className={styles.table} style={{ tableLayout }}>
                <TableHeader>
                    <TableRow>
                        {columns.map((col) => (
                            <TableHead
                                key={col.colKey}
                                style={{ width: col.width, textAlign: col.align }}
                                aria-sort={
                                    col.sorter
                                        ? sort?.key === col.colKey
                                            ? sort.direction === 1
                                                ? "ascending"
                                                : "descending"
                                            : "none"
                                        : undefined
                                }>
                                {col.sorter ? (
                                    <button
                                        type="button"
                                        className="flex gap-2"
                                        onClick={() =>
                                            setSort({
                                                key: col.colKey,
                                                direction: sort?.key === col.colKey && sort.direction === 1 ? -1 : 1
                                            })
                                        }>
                                        {col.title}
                                        <span aria-hidden="true">↕</span>
                                    </button>
                                ) : (
                                    col.title
                                )}
                            </TableHead>
                        ))}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {loading ? (
                        <TableRow>
                            <TableCell colSpan={columns.length}>
                                <Loading />
                            </TableCell>
                        </TableRow>
                    ) : rows.length ? (
                        rows.map((row, index) => (
                            <TableRow key={toPlainText(getRowField(row, String(rowKey))) || index}>
                                {columns.map((col) => (
                                    <TableCell key={col.colKey} style={{ textAlign: col.align }}>
                                        {typeof col.cell === "function"
                                            ? col.cell({ row, rowIndex: index })
                                            : toPlainText(
                                                  getRowField(
                                                      row,
                                                      typeof col.cell === "string" ? col.cell : col.colKey
                                                  ) ?? ""
                                              )}
                                    </TableCell>
                                ))}
                            </TableRow>
                        ))
                    ) : (
                        <TableRow>
                            <TableCell colSpan={columns.length} className="py-12 text-center text-muted-foreground">
                                {empty ?? t("noData")}
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
            {pagination && (
                <nav data-slot="pagination" className={styles.pagination} aria-label={t("paginationLabel")}>
                    <span className="m-kicker">
                        {pagination.total} ITEMS · {current} / {pages}
                    </span>
                    {pagination.showPageSize && (
                        <Select
                            className="w-28 font-mono text-xs"
                            size="small"
                            ariaLabel={t("pageSizeLabel")}
                            value={pagination.pageSize}
                            disabled={loading}
                            onChange={(value) => pagination.onChange({ current: 1, pageSize: Number(value) })}
                            options={(pagination.pageSizeOptions ?? [10, 20, 50]).map((size) => ({
                                value: size,
                                label: `${size} / PAGE`
                            }))}
                        />
                    )}
                    <Button
                        variant="outline"
                        theme="default"
                        size="small"
                        aria-label={t("previousPage")}
                        disabled={current <= 1 || loading}
                        onClick={() => pagination.onChange({ current: current - 1, pageSize: pagination.pageSize })}>
                        <ChevronLeft className="size-4" />
                    </Button>
                    <Button
                        variant="outline"
                        theme="default"
                        size="small"
                        aria-label={t("nextPage")}
                        disabled={current >= pages || loading}
                        onClick={() => pagination.onChange({ current: current + 1, pageSize: pagination.pageSize })}>
                        <ChevronRight className="size-4" />
                    </Button>
                </nav>
            )}
        </div>
    );
}
