/** @vitest-environment jsdom */
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { DataTable, type DataTableColumn } from "@/components/marathon/data-table";
import i18n from "@/i18n";

afterEach(async () => {
    cleanup();
    await i18n.changeLanguage("zhCN");
});

const rows = [
    { id: "c", name: "Charlie" },
    { id: "a", name: "Alpha" },
    { id: "b", name: "Bravo" }
];
const columns: DataTableColumn<(typeof rows)[number]>[] = [
    { colKey: "name", title: "Name", sorter: (a, b) => a.name.localeCompare(b.name) }
];

function LocalTable() {
    const [page, setPage] = useState({ current: 1, pageSize: 2 });
    return (
        <DataTable data={rows} rowKey="id" columns={columns} pagination={{ ...page, total: 3, onChange: setPage }} />
    );
}

describe("Marathon tables", () => {
    it("paginates local rows and preserves sorting across pages", async () => {
        const user = userEvent.setup();
        render(<LocalTable />);
        expect(screen.queryByText("Bravo")).toBeNull();
        await user.click(screen.getByRole("button", { name: "Name" }));
        expect(screen.queryByText("Charlie")).toBeNull();
        expect(screen.getByText("Alpha")).toBeTruthy();
        await user.click(screen.getByRole("button", { name: "下一页" }));
        expect(screen.getByText("Charlie")).toBeTruthy();
        expect(screen.queryByText("Alpha")).toBeNull();
        expect(screen.getByRole("columnheader").getAttribute("aria-sort")).toBe("ascending");
    });

    it("does not slice an already paginated API response on later pages", () => {
        render(
            <DataTable
                data={[{ id: "40", name: "Page three" }]}
                rowKey="id"
                columns={columns}
                pagination={{ current: 3, pageSize: 20, total: 41, onChange: () => {} }}
            />
        );
        expect(screen.getByText("Page three")).toBeTruthy();
    });

    it("respects explicit paginationMode='server' even when data.length equals total", () => {
        render(
            <DataTable
                data={rows.slice(0, 2)}
                rowKey="id"
                columns={columns}
                paginationMode="server"
                pagination={{ current: 2, pageSize: 1, total: 2, onChange: () => {} }}
            />
        );
        expect(screen.getByText("Charlie")).toBeTruthy();
        expect(screen.getByText("Alpha")).toBeTruthy();
    });

    it("respects explicit paginationMode='client' regardless of total", () => {
        render(
            <DataTable
                data={rows}
                rowKey="id"
                columns={columns}
                paginationMode="client"
                pagination={{ current: 2, pageSize: 2, total: 99, onChange: () => {} }}
            />
        );
        expect(screen.getByText("Bravo")).toBeTruthy();
        expect(screen.queryByText("Charlie")).toBeNull();
    });

    it("announces an empty result and disables pagination while loading", () => {
        const { rerender } = render(<DataTable data={[]} rowKey="id" columns={columns} empty="No matching records" />);
        expect(screen.getByText("No matching records")).toBeTruthy();
        rerender(
            <DataTable
                data={[]}
                rowKey="id"
                columns={columns}
                loading
                pagination={{ current: 1, pageSize: 20, total: 41, onChange: () => {} }}
            />
        );
        expect(screen.getByRole("button", { name: "下一页" })).toHaveProperty("disabled", true);
    });

    it("reactively updates empty text and pagination ARIA labels when language changes", async () => {
        render(
            <DataTable
                data={[]}
                rowKey="id"
                columns={columns}
                pagination={{ current: 1, pageSize: 10, total: 20, showPageSize: true, onChange: () => {} }}
            />
        );
        expect(screen.getByText("暂无数据")).toBeTruthy();
        expect(screen.getByRole("navigation", { name: "分页" })).toBeTruthy();
        expect(screen.getByRole("combobox", { name: "每页条数" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "上一页" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "下一页" })).toBeTruthy();

        await act(() => i18n.changeLanguage("enUS"));
        expect(screen.getByText("No data")).toBeTruthy();
        expect(screen.getByRole("navigation", { name: "Pagination" })).toBeTruthy();
        expect(screen.getByRole("combobox", { name: "Rows per page" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Previous page" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Next page" })).toBeTruthy();
    });
});
