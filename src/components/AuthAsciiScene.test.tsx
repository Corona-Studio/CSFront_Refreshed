/** @vitest-environment jsdom */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AuthAsciiScene from "@/components/AuthAsciiScene";
import "@/i18n";

const state = vi.hoisted(() => ({ pathname: "/auth/login", dynamicIndex: 0 }));

vi.mock("next/navigation", () => ({
    usePathname: () => state.pathname
}));

vi.mock("next/dynamic", () => ({
    default: () => {
        const labels = ["auth-ascii-fluid", "auth-ascii-knot", "kinetic-ascii-background"] as const;
        const testId = labels[state.dynamicIndex] ?? `dynamic-${state.dynamicIndex}`;
        state.dynamicIndex += 1;
        return function MockDynamicScene(props: { variant?: string }) {
            return <div data-testid={testId} data-variant={props.variant ?? ""} />;
        };
    }
}));

afterEach(() => {
    cleanup();
    state.pathname = "/auth/login";
});

describe("AuthAsciiScene dynamic scene splitting", () => {
    it("renders only KineticAsciiBackground on /auth/login", () => {
        state.pathname = "/auth/login";
        render(<AuthAsciiScene />);
        expect(screen.getByTestId("kinetic-ascii-background").getAttribute("data-variant")).toBe("login");
        expect(screen.queryByTestId("auth-ascii-knot")).toBeNull();
        expect(screen.queryByTestId("auth-ascii-fluid")).toBeNull();
    });

    it("renders only AuthAsciiFluid on /auth/register routes", () => {
        state.pathname = "/auth/register";
        render(<AuthAsciiScene />);
        expect(screen.getByTestId("auth-ascii-fluid")).toBeTruthy();
        expect(screen.queryByTestId("auth-ascii-knot")).toBeNull();
        expect(screen.queryByTestId("kinetic-ascii-background")).toBeNull();
    });

    it("renders only AuthAsciiKnot on password recovery routes", () => {
        state.pathname = "/auth/forgetPassword";
        const { rerender } = render(<AuthAsciiScene />);
        expect(screen.getByTestId("auth-ascii-knot")).toBeTruthy();
        expect(screen.queryByTestId("auth-ascii-fluid")).toBeNull();
        expect(screen.queryByTestId("kinetic-ascii-background")).toBeNull();

        state.pathname = "/auth/resetPassword";
        rerender(<AuthAsciiScene />);
        expect(screen.getByTestId("auth-ascii-knot")).toBeTruthy();
    });
});
