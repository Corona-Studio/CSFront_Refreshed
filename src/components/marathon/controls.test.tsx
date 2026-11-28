/** @vitest-environment jsdom */
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Badge, Button, Dialog, Input, Select, Tag } from "@/components/marathon/controls";
import { Alert, Empty, Loading } from "@/components/marathon/layout";
import i18n from "@/i18n";

afterEach(async () => {
    cleanup();
    await i18n.changeLanguage("zhCN");
});

describe("Marathon confirmation", () => {
    it("prevents duplicate actions through a loading button", async () => {
        const clicked = vi.fn();
        const user = userEvent.setup();
        render(
            <Button loading onClick={clicked}>
                Save
            </Button>
        );
        await user.click(screen.getByRole("button", { name: "Save" }));
        expect(clicked).not.toHaveBeenCalled();
        expect(screen.getByRole("button").getAttribute("aria-busy")).toBe("true");
    });

    it("does not close on Escape while a mutation is in flight", async () => {
        const close = vi.fn();
        const user = userEvent.setup();
        render(
            <Dialog visible header="Delete record" confirmLoading onClose={close}>
                <p>Wait for completion</p>
            </Dialog>
        );
        expect(screen.getByRole("dialog", { name: "Delete record" })).toBeTruthy();
        await user.keyboard("{Escape}");
        expect(close).not.toHaveBeenCalled();
    });

    it("supports keyboard cancellation when idle", async () => {
        const close = vi.fn();
        const user = userEvent.setup();
        render(
            <Dialog visible header="Confirm change" onClose={close}>
                <p>Review this change</p>
            </Dialog>
        );
        await user.keyboard("{Escape}");
        expect(close).toHaveBeenCalledOnce();
    });
});

describe("Marathon tags, badges, and reactive i18n", () => {
    it("renders semantic tones for Tag themes including primary and warning", () => {
        render(
            <div>
                <Tag theme="primary">Sponsor</Tag>
                <Tag theme="success">Active</Tag>
                <Tag theme="danger">Banned</Tag>
                <Tag theme="warning">Pending</Tag>
                <Tag theme="info">Info</Tag>
            </div>
        );
        expect(screen.getByText("Sponsor").className).toContain("text-primary-ink");
        expect(screen.getByText("Active").className).toContain("text-success");
        expect(screen.getByText("Banned").className).toContain("text-destructive");
        expect(screen.getByText("Pending").className).toContain("text-warning");
        expect(screen.getByText("Info").className).toContain("text-chart-3");
    });

    it("passes Badge semantic theme props to Tag tones", () => {
        render(
            <div>
                <Badge count="Paid" theme="success" />
                <Badge count="Unpaid" theme="warning" />
                <Badge count="Sponsor" theme="primary" />
                <Badge count="Alert" theme="danger" />
                <Badge count="Default" />
            </div>
        );
        expect(screen.getByText("Paid").getAttribute("data-theme")).toBe("success");
        expect(screen.getByText("Unpaid").getAttribute("data-theme")).toBe("warning");
        expect(screen.getByText("Sponsor").getAttribute("data-theme")).toBe("primary");
        expect(screen.getByText("Alert").getAttribute("data-theme")).toBe("danger");
        expect(screen.getByText("Default").getAttribute("data-theme")).toBe("default");
    });

    it("updates control and layout labels reactively on language switch", async () => {
        const { unmount } = render(
            <div>
                <Input value="query" clearable onChange={() => {}} />
                <Select options={[{ value: "a", label: "Option A" }]} />
                <Alert message="Notice" close />
                <Loading />
                <Empty />
            </div>
        );

        expect(screen.getByRole("button", { name: "清除" })).toBeTruthy();
        expect(screen.getByRole("combobox", { name: "选择" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "关闭" })).toBeTruthy();
        expect(screen.getByText("加载中")).toBeTruthy();
        expect(screen.getByText("暂无数据")).toBeTruthy();

        await act(() => i18n.changeLanguage("enUS"));
        expect(screen.getByRole("button", { name: "Clear" })).toBeTruthy();
        expect(screen.getByRole("combobox", { name: "Select" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();
        expect(screen.getByText("Loading")).toBeTruthy();
        expect(screen.getByText("No data")).toBeTruthy();

        unmount();
        await act(() => i18n.changeLanguage("zhCN"));
        render(
            <Dialog visible header="Confirm">
                <p>Body</p>
            </Dialog>
        );
        expect(screen.getByRole("button", { name: "取消" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "确认" })).toBeTruthy();

        await act(() => i18n.changeLanguage("enUS"));
        expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Confirm" })).toBeTruthy();
    });
});
