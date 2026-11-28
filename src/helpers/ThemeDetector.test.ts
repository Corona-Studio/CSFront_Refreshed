/** @vitest-environment jsdom */
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    applyTheme,
    getCurrentPageTheme,
    getTheme,
    getThemePreference,
    setTheme,
    useTheme,
    useThemeDetector,
    useThemePreference
} from "@/helpers/ThemeDetector";

describe("ThemeDetector", () => {
    let mediaQuery: EventTarget & { matches: boolean };

    beforeEach(() => {
        localStorage.clear();
        document.documentElement.removeAttribute("theme-mode");
        document.documentElement.style.colorScheme = "";
        mediaQuery = Object.assign(new EventTarget(), { matches: false });
        Object.defineProperty(window, "matchMedia", {
            configurable: true,
            writable: true,
            value: vi.fn(() => mediaQuery)
        });
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
    });

    describe("applyTheme", () => {
        it("applies the dark theme attribute and color scheme", () => {
            applyTheme("dark");
            expect(document.documentElement.getAttribute("theme-mode")).toBe("dark");
            expect(document.documentElement.style.colorScheme).toBe("dark");
        });

        it("removes the dark theme attribute for light mode", () => {
            applyTheme("dark");
            applyTheme("light");
            expect(document.documentElement.getAttribute("theme-mode")).toBeNull();
            expect(document.documentElement.style.colorScheme).toBe("light");
        });

        it("does not throw during SSR when document is undefined", () => {
            vi.stubGlobal("document", undefined);
            expect(() => applyTheme("dark")).not.toThrow();
        });
    });

    describe("theme preferences", () => {
        it("defaults to the system theme for missing or invalid preferences", () => {
            mediaQuery.matches = true;
            expect(getThemePreference()).toBe("system");
            expect(getTheme()).toBe("dark");
            expect(getCurrentPageTheme()).toBe(true);

            localStorage.setItem("theme", "invalid");
            expect(getThemePreference()).toBe("system");
            expect(getTheme()).toBe("dark");
        });

        it.each(["light", "dark"] as const)("preserves existing %s preferences regardless of the system", (theme) => {
            localStorage.setItem("theme", theme);
            mediaQuery.matches = theme !== "dark";
            expect(getThemePreference()).toBe(theme);
            expect(getTheme()).toBe(theme);
            expect(getCurrentPageTheme()).toBe(theme === "dark");
        });

        it.each(["light", "dark", "system"] as const)("persists and applies the %s selection", (preference) => {
            mediaQuery.matches = true;
            const onChange = vi.fn();
            window.addEventListener("csfront:theme-change", onChange);

            setTheme(preference);

            expect(localStorage.getItem("theme")).toBe(preference);
            expect(getThemePreference()).toBe(preference);
            expect(document.documentElement.style.colorScheme).toBe(preference === "system" ? "dark" : preference);
            expect(onChange).toHaveBeenCalledOnce();
            window.removeEventListener("csfront:theme-change", onChange);
        });

        it("follows live system changes after switching back from a manual preference", () => {
            setTheme("light");
            const { result, unmount } = renderHook(() => ({
                theme: useTheme(),
                preference: useThemePreference(),
                isDark: useThemeDetector()
            }));

            expect(result.current).toEqual({ theme: "light", preference: "light", isDark: false });

            act(() => {
                setTheme("system");
            });
            expect(result.current).toEqual({ theme: "light", preference: "system", isDark: false });

            act(() => {
                mediaQuery.matches = true;
                mediaQuery.dispatchEvent(new Event("change"));
            });
            expect(result.current).toEqual({ theme: "dark", preference: "system", isDark: true });
            expect(document.documentElement.style.colorScheme).toBe("dark");
            expect(localStorage.getItem("theme")).toBe("system");

            act(() => {
                mediaQuery.matches = false;
                mediaQuery.dispatchEvent(new Event("change"));
            });
            expect(result.current).toEqual({ theme: "light", preference: "system", isDark: false });
            expect(document.documentElement.style.colorScheme).toBe("light");

            unmount();

            mediaQuery.matches = true;
            mediaQuery.dispatchEvent(new Event("change"));
            expect(document.documentElement.style.colorScheme).toBe("light");
        });

        it("ignores system changes while a manual theme is selected", () => {
            setTheme("light");
            const { result } = renderHook(() => useTheme());
            expect(result.current).toBe("light");

            act(() => {
                mediaQuery.matches = true;
                mediaQuery.dispatchEvent(new Event("change"));
            });
            expect(result.current).toBe("light");
            expect(document.documentElement.style.colorScheme).toBe("light");
        });

        it("applies theme changes from other tabs and storage clearing", () => {
            const { result } = renderHook(() => useTheme());
            expect(result.current).toBe("light");

            act(() => {
                localStorage.setItem("theme", "dark");
                window.dispatchEvent(new StorageEvent("storage", { key: "theme" }));
            });
            expect(result.current).toBe("dark");
            expect(document.documentElement.style.colorScheme).toBe("dark");

            act(() => {
                localStorage.clear();
                window.dispatchEvent(new StorageEvent("storage", { key: null }));
            });
            expect(result.current).toBe("light");
            expect(document.documentElement.style.colorScheme).toBe("light");

            act(() => {
                localStorage.setItem("theme", "dark");
                window.dispatchEvent(new StorageEvent("storage", { key: "language" }));
            });
            expect(result.current).toBe("light");
        });

        it("exposes the selected preference separately from the resolved theme", () => {
            setTheme("system");
            const { result } = renderHook(() => ({
                preference: useThemePreference(),
                theme: useTheme()
            }));
            expect(result.current.preference).toBe("system");
            expect(result.current.theme).toBe("light");
        });

        it("returns safe defaults during SSR when window is undefined", () => {
            vi.stubGlobal("window", undefined);
            expect(getThemePreference()).toBe("system");
            expect(getTheme()).toBe("light");
            expect(() => setTheme("dark")).not.toThrow();
        });
    });
});
