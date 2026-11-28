/** @vitest-environment jsdom */
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Providers from "@/app/providers";
import { I18NLangKey } from "@/helpers/StorageHelper";
import i18n from "@/i18n";

vi.mock("@/lib/storage", () => ({
    default: {
        removeItem: vi.fn(() => Promise.resolve())
    }
}));

vi.mock("sonner", () => ({
    Toaster: () => null
}));

beforeEach(async () => {
    localStorage.clear();
    document.documentElement.lang = "zh-CN";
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
    localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    await i18n.changeLanguage("zhCN");
});

describe("Providers post-hydration language restoration", () => {
    it("defers persisted language switch until after requestAnimationFrame and updates skip link", async () => {
        localStorage.setItem(I18NLangKey, "enUS");
        let queuedFrame: FrameRequestCallback | undefined;
        const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
            queuedFrame = cb;
            return 42;
        });
        const cancelSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

        render(
            <Providers>
                <div>App content</div>
            </Providers>
        );

        // Must stay on zhCN synchronously after mount so hydration commits cleanly without #418.
        expect(i18n.language).toBe("zhCN");
        expect(screen.getByRole("link", { name: "跳转到正文" }).getAttribute("href")).toBe("#main-content");
        expect(rafSpy).toHaveBeenCalledTimes(1);

        await act(async () => {
            queuedFrame?.(16);
        });

        await waitFor(() => expect(i18n.language).toBe("enUS"));
        expect(document.documentElement.lang).toBe("en");
        expect(screen.getByRole("link", { name: "Skip to main content" })).toBeTruthy();
        expect(cancelSpy).not.toHaveBeenCalled();
    });

    it("cancels the deferred language animation frame on unmount", () => {
        localStorage.setItem(I18NLangKey, "enUS");
        vi.spyOn(window, "requestAnimationFrame").mockReturnValue(99);
        const cancelSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

        const { unmount } = render(
            <Providers>
                <div>App content</div>
            </Providers>
        );
        unmount();
        expect(cancelSpy).toHaveBeenCalledWith(99);
        expect(i18n.language).toBe("zhCN");
    });
});
