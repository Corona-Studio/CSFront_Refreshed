/** @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import ConsoleShell from "@/components/marathon/console-shell";
import type { SessionValidationResult } from "@/helpers/SessionHelper";

const state = vi.hoisted(() => {
    const replace = vi.fn();
    return {
        path: "/admin/users",
        replace,
        router: { replace },
        searchParams: new URLSearchParams(),
        validateSession: vi.fn<() => Promise<SessionValidationResult>>(),
        hasAdminRole: vi.fn<(token: string | null | undefined) => boolean>(() => false)
    };
});

vi.mock("next/navigation", () => ({
    usePathname: () => state.path,
    useRouter: () => state.router,
    useSearchParams: () => state.searchParams
}));
vi.mock("@/helpers/SessionHelper", () => ({
    validateSessionAsync: state.validateSession,
    hasAdminRole: state.hasAdminRole
}));
vi.mock("react-i18next", async (importOriginal) => ({
    ...(await importOriginal<typeof import("react-i18next")>()),
    useTranslation: () => ({ t: (key: string) => key })
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    state.path = "/admin/users";
    state.hasAdminRole.mockReturnValue(false);
});

describe("Console session gate", () => {
    it("redirects a rejected user session to login without mounting account queries", async () => {
        state.path = "/user";
        state.validateSession.mockResolvedValue({
            isAuthenticated: false,
            isAdmin: false,
            isPaid: false,
            token: null
        });
        render(
            <ConsoleShell>
                <div>Account data</div>
            </ConsoleShell>
        );
        await waitFor(() => expect(state.replace).toHaveBeenCalledWith("/auth/login?redirect=%2Fuser"));
        expect(state.validateSession).toHaveBeenCalledTimes(1);
        expect(screen.queryByText("Account data")).toBeNull();
    });

    it("does not mount protected children while authorization is pending or denied", async () => {
        let resolve: (session: SessionValidationResult) => void = () => {};
        state.validateSession.mockReturnValue(
            new Promise<SessionValidationResult>((r) => {
                resolve = r;
            })
        );
        render(
            <ConsoleShell admin>
                <div>Protected data</div>
            </ConsoleShell>
        );
        expect(screen.getByText("verifyingSession")).toBeTruthy();
        expect(screen.queryByText("Protected data")).toBeNull();
        resolve({ isAuthenticated: false, isAdmin: false, isPaid: false, token: null });
        await waitFor(() => expect(state.replace).toHaveBeenCalledWith("/auth/login?redirect=%2Fadmin%2Fusers"));
        expect(state.validateSession).toHaveBeenCalledTimes(1);
        expect(screen.queryByText("Protected data")).toBeNull();
    });

    it("redirects an authenticated non-admin user from /admin to /user in a single validation call", async () => {
        state.path = "/admin/users";
        state.validateSession.mockResolvedValue({
            isAuthenticated: true,
            isAdmin: false,
            isPaid: true,
            token: "user-token"
        });
        render(
            <ConsoleShell admin>
                <div>Admin secrets</div>
            </ConsoleShell>
        );
        await waitFor(() => expect(state.replace).toHaveBeenCalledWith("/user"));
        expect(state.validateSession).toHaveBeenCalledTimes(1);
        expect(screen.queryByText("Admin secrets")).toBeNull();
    });

    it("shows the admin shortcut on /user for admins in a single validation call", async () => {
        state.path = "/user";
        state.validateSession.mockResolvedValue({
            isAuthenticated: true,
            isAdmin: true,
            isPaid: true,
            token: "admin-token"
        });
        render(
            <ConsoleShell>
                <div>User dashboard</div>
            </ConsoleShell>
        );
        expect(await screen.findByText("User dashboard")).toBeTruthy();
        expect(state.validateSession).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("navigation", { name: "userNavigation" })).toBeTruthy();
        expect(screen.getByRole("link", { name: "adminCenter" }).getAttribute("href")).toBe("/admin");
    });

    it("mounts children after validation and re-validates the next protected path before mounting it", async () => {
        state.validateSession
            .mockResolvedValueOnce({
                isAuthenticated: true,
                isAdmin: true,
                isPaid: true,
                token: "admin-token"
            })
            .mockReturnValue(new Promise(() => {}));
        const { rerender } = render(
            <ConsoleShell admin>
                <div>Users data</div>
            </ConsoleShell>
        );
        expect(await screen.findByText("Users data")).toBeTruthy();
        expect(screen.getByRole("navigation", { name: "adminNavigation" })).toBeTruthy();
        expect(state.validateSession).toHaveBeenCalledTimes(1);

        state.path = "/admin/builds";
        rerender(
            <ConsoleShell admin>
                <div>Build data</div>
            </ConsoleShell>
        );
        expect(screen.queryByText("Build data")).toBeNull();
        expect(screen.getByText("verifyingSession")).toBeTruthy();
        expect(state.validateSession).toHaveBeenCalledTimes(2);
    });

    it("redirects to login when validation fails transiently", async () => {
        state.path = "/user/device";
        state.validateSession.mockRejectedValue(new Error("Network error"));
        render(
            <ConsoleShell>
                <div>Device list</div>
            </ConsoleShell>
        );
        await waitFor(() => expect(state.replace).toHaveBeenCalledWith("/auth/login"));
        expect(screen.queryByText("Device list")).toBeNull();
    });
});
