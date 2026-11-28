/** @vitest-environment jsdom */
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import ErrorPage from "@/app/error";
import GlobalError from "@/app/global-error";
import i18n from "@/i18n";

afterEach(async () => {
    cleanup();
    await i18n.changeLanguage("zhCN");
});

describe("Error boundaries", () => {
    it("localizes ErrorPage and prefers retry over reset when provided", async () => {
        const user = userEvent.setup();
        const reset = vi.fn();
        const retry = vi.fn();

        render(<ErrorPage error={new Error("Boom")} reset={reset} retry={retry} />);
        expect(screen.getByRole("heading", { name: "页面暂时不可用" })).toBeTruthy();
        expect(screen.getByText("请重试，或稍后返回。")).toBeTruthy();

        await user.click(screen.getByRole("button", { name: "重新加载" }));
        expect(retry).toHaveBeenCalledTimes(1);
        expect(reset).not.toHaveBeenCalled();

        await act(() => i18n.changeLanguage("enUS"));
        expect(screen.getByRole("heading", { name: "Page temporarily unavailable" })).toBeTruthy();
        expect(screen.getByText("Please try again, or come back later.")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Reload" })).toBeTruthy();
    });

    it("falls back to reset on ErrorPage when retry is omitted", async () => {
        const user = userEvent.setup();
        const reset = vi.fn();

        render(<ErrorPage error={new Error("Boom")} reset={reset} />);
        await user.click(screen.getByRole("button", { name: "重新加载" }));
        expect(reset).toHaveBeenCalledTimes(1);
    });

    it("renders GlobalError with its own html and body document in the active locale", async () => {
        const zhHtml = renderToStaticMarkup(<GlobalError error={new Error("Fatal")} reset={() => {}} />);
        expect(zhHtml).toContain('<html lang="zh-CN"');
        expect(zhHtml).toContain("<body");
        expect(zhHtml).toContain("应用发生错误");
        expect(zhHtml).toContain("页面遇到意外错误，请尝试重新加载。");
        expect(zhHtml).toContain("重新加载");

        await i18n.changeLanguage("enUS");
        const enHtml = renderToStaticMarkup(<GlobalError error={new Error("Fatal")} reset={() => {}} />);
        expect(enHtml).toContain('<html lang="en"');
        expect(enHtml).toContain("Application error");
        expect(enHtml).toContain("An unexpected error occurred. Please try reloading the page.");
        expect(enHtml).toContain("Reload");
    });
});
