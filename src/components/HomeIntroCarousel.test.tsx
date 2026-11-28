/** @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import HomeIntroCarousel from "@/components/HomeIntroCarousel";
import i18n from "@/i18n";

beforeEach(async () => {
    await i18n.changeLanguage("zhCN");
    vi.useFakeTimers();
    vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: false }))
    );
});

afterEach(async () => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    await i18n.changeLanguage("zhCN");
});

function renderCarousel() {
    render(
        <I18nextProvider i18n={i18n}>
            <HomeIntroCarousel />
        </I18nextProvider>
    );
}

it("cycles introductions and their destinations together, including wrapping to LauncherX", async () => {
    renderCarousel();
    expect(screen.getByRole("link", { name: "下载 LauncherX" }).getAttribute("href")).toBe("/lx/download");
    await act(() => vi.advanceTimersByTime(6000));
    expect(screen.getByRole("link", { name: "探索 ProjBobcat" }).getAttribute("href")).toBe(
        "https://github.com/Corona-Studio/ProjBobcat"
    );
    expect(screen.getByRole("button", { name: "查看 ProjBobcat 介绍" }).getAttribute("aria-pressed")).toBe("true");
    await act(() => vi.advanceTimersByTime(6000));
    expect(screen.getByRole("link", { name: "探索 ConnectX" }).getAttribute("href")).toBe(
        "https://github.com/Corona-Studio/ConnectX"
    );
    await act(() => vi.advanceTimersByTime(6000));
    expect(screen.getByRole("link", { name: "下载 LauncherX" })).toBeTruthy();
});

it("supports manual selection and translates the currently selected action", async () => {
    renderCarousel();
    fireEvent.click(screen.getByRole("button", { name: "查看 ConnectX 介绍" }));
    const action = screen.getByRole("link", { name: "探索 ConnectX" });
    expect(action.getAttribute("target")).toBe("_blank");
    expect(action.getAttribute("rel")).toBe("noopener noreferrer");
    await act(() => i18n.changeLanguage("enUS"));
    expect(screen.getByRole("link", { name: "Explore ConnectX" }).getAttribute("href")).toBe(
        "https://github.com/Corona-Studio/ConnectX"
    );
    expect(screen.queryByRole("link", { name: "Download LauncherX" })).toBeNull();
});

it("pauses while hovering, focusing, or explicitly paused", async () => {
    renderCarousel();
    const viewport = screen.getByRole("region").firstElementChild;
    if (!viewport) throw new Error("Expected carousel viewport element");
    fireEvent.mouseEnter(viewport);
    await act(() => vi.advanceTimersByTime(12000));
    expect(screen.getByRole("link", { name: "下载 LauncherX" })).toBeTruthy();
    fireEvent.mouseLeave(viewport);
    const action = screen.getByRole("link", { name: "下载 LauncherX" });
    fireEvent.focus(action);
    await act(() => vi.advanceTimersByTime(12000));
    expect(screen.getByRole("link", { name: "下载 LauncherX" })).toBeTruthy();
    fireEvent.blur(action, { relatedTarget: document.body });
    fireEvent.click(screen.getByRole("button", { name: "暂停自动轮播" }));
    await act(() => vi.advanceTimersByTime(12000));
    expect(screen.getByRole("link", { name: "下载 LauncherX" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "继续自动轮播" }));
    await act(() => vi.advanceTimersByTime(6000));
    expect(screen.getByRole("link", { name: "探索 ProjBobcat" })).toBeTruthy();
});

it("continues autoplay after a pointer selection leaves the selector focused", async () => {
    renderCarousel();
    await act(() => vi.advanceTimersByTime(3000));
    const selector = screen.getByRole("button", { name: "查看 ConnectX 介绍" });
    fireEvent.pointerDown(selector);
    act(() => selector.focus());
    fireEvent.click(selector);
    expect(document.activeElement).toBe(selector);
    await act(() => vi.advanceTimersByTime(5999));
    expect(selector.getAttribute("aria-pressed")).toBe("true");
    await act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole("link", { name: "下载 LauncherX" })).toBeTruthy();
    await act(() => vi.advanceTimersByTime(6000));
    expect(screen.getByRole("link", { name: "探索 ProjBobcat" })).toBeTruthy();
});

it("resumes autoplay with the playback button still keyboard focused", async () => {
    renderCarousel();
    const playback = screen.getByRole("button", { name: "暂停自动轮播" });
    act(() => playback.focus());
    fireEvent.keyDown(playback, { key: "Enter" });
    fireEvent.click(playback);
    await act(() => vi.advanceTimersByTime(12000));
    expect(screen.getByRole("link", { name: "下载 LauncherX" })).toBeTruthy();
    fireEvent.keyDown(playback, { key: "Enter" });
    fireEvent.click(playback);
    await act(() => vi.advanceTimersByTime(6000));
    expect(screen.getByRole("link", { name: "探索 ProjBobcat" })).toBeTruthy();
});

it("keeps automatic motion off for reduced-motion users while allowing selection", async () => {
    vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }))
    );
    renderCarousel();
    await act(() => vi.advanceTimersByTime(12000));
    expect(screen.getByRole("link", { name: "下载 LauncherX" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "查看 ConnectX 介绍" }));
    expect(screen.getByRole("link", { name: "探索 ConnectX" })).toBeTruthy();
});
