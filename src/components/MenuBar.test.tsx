/** @vitest-environment jsdom */
import { act, cleanup, render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import MenuBar from "@/components/MenuBar";
import i18n from "@/i18n";

vi.mock("next/navigation", () => ({
    usePathname: () => "/"
}));

beforeEach(async () => {
    await i18n.changeLanguage("zhCN");
    vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({
            matches: false,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn()
        }))
    );
});

afterEach(async () => {
    cleanup();
    vi.unstubAllGlobals();
    await i18n.changeLanguage("zhCN");
});

describe("MenuBar accessible labels", () => {
    it("uses localized ARIA labels that react to language switches", async () => {
        render(
            <I18nextProvider i18n={i18n}>
                <MenuBar />
            </I18nextProvider>
        );

        expect(screen.getByRole("link", { name: "Corona Studio 首页" })).toBeTruthy();
        expect(screen.getByRole("navigation", { name: "主导航" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "语言设置" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "导航菜单" })).toBeTruthy();

        await act(() => i18n.changeLanguage("enUS"));
        expect(screen.getByRole("link", { name: "Corona Studio home" })).toBeTruthy();
        expect(screen.getByRole("navigation", { name: "Main navigation" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Language settings" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Navigation menu" })).toBeTruthy();
    });
});
