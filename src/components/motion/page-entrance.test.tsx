/** @vitest-environment jsdom */
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import PageEntrance from "@/components/motion/page-entrance";

const state = vi.hoisted(() => ({ path: "/", allowed: true, animate: vi.fn(), cancel: vi.fn() }));
const originalAnimateDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");

vi.mock("next/navigation", () => ({ usePathname: () => state.path }));
vi.mock("@/components/motion/preferences", () => ({ useMotionAllowed: () => state.allowed }));
vi.mock("motion/mini", () => ({ animate: state.animate }));

afterEach(() => {
    cleanup();
    state.path = "/";
    state.allowed = true;
    vi.clearAllMocks();
    if (originalAnimateDescriptor) {
        Object.defineProperty(HTMLElement.prototype, "animate", originalAnimateDescriptor);
    } else {
        Reflect.deleteProperty(HTMLElement.prototype, "animate");
    }
});

it("keeps the first paint visible and animates subsequent navigation", () => {
    Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: vi.fn() });
    state.animate.mockReturnValue({ cancel: state.cancel });
    const { rerender, unmount } = render(<PageEntrance>Home</PageEntrance>);
    expect(state.animate).not.toHaveBeenCalled();
    state.path = "/lx";
    rerender(<PageEntrance>LauncherX</PageEntrance>);
    expect(state.animate).toHaveBeenCalledOnce();
    unmount();
    expect(state.cancel).toHaveBeenCalledOnce();
});

it("leaves reduced-motion navigation static", () => {
    state.allowed = false;
    const { rerender } = render(<PageEntrance>Home</PageEntrance>);
    state.path = "/lx";
    rerender(<PageEntrance>LauncherX</PageEntrance>);
    expect(state.animate).not.toHaveBeenCalled();
});
