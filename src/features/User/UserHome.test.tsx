/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { notify } from "@/components/marathon";
import { checkIsPaidImpl } from "@/helpers/PaymentHelper";
import { clearSessionAsync, getAccountEmailAsync } from "@/helpers/SessionHelper";
import { StoredAuthUserId, StoredAuthUserName, getAuthTokenAsync, getStorageItemAsync } from "@/helpers/StorageHelper";
import { useNavigate } from "@/lib/navigation";
import { getLauncherNotificationsAsync } from "@/requests/LxNotificationRequests";
import { getUserCurrentChannelAsync, revokeUserAccountAsync } from "@/requests/LxUserRequests";

import UserHome from "./UserHome";

vi.mock("react-i18next", async (importOriginal) => ({
    ...(await importOriginal<typeof import("react-i18next")>()),
    useTranslation: () => ({ t: (key: string) => key, i18n: { resolvedLanguage: "zhCN" } })
}));
vi.mock("@/helpers/PaymentHelper", () => ({ checkIsPaidImpl: vi.fn() }));
vi.mock("@/helpers/SessionHelper", () => ({
    clearSessionAsync: vi.fn(),
    getAccountEmailAsync: vi.fn()
}));
vi.mock("@/helpers/StorageHelper", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/helpers/StorageHelper")>()),
    getAuthTokenAsync: vi.fn(),
    getStorageItemAsync: vi.fn()
}));
vi.mock("@/lib/navigation", () => ({ useNavigate: vi.fn() }));
vi.mock("@/requests/LxNotificationRequests", () => ({ getLauncherNotificationsAsync: vi.fn() }));
vi.mock("@/requests/LxUserRequests", () => ({
    getUserCurrentChannelAsync: vi.fn(),
    revokeUserAccountAsync: vi.fn()
}));

const mockNavigate = vi.fn();

function renderUserHome() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
        <QueryClientProvider client={client}>
            <UserHome />
        </QueryClientProvider>
    );
    return client;
}

beforeEach(() => {
    vi.mocked(useNavigate).mockReturnValue(mockNavigate);
    vi.mocked(getAuthTokenAsync).mockResolvedValue("user-token");
    vi.mocked(getAccountEmailAsync).mockResolvedValue("steve@example.com");
    vi.mocked(getStorageItemAsync).mockImplementation(async (key) => {
        if (key === StoredAuthUserName) return "steve";
        if (key === StoredAuthUserId) return "uid-1";
        return null;
    });
    vi.mocked(getUserCurrentChannelAsync).mockResolvedValue({
        status: 200,
        response: { branch: "main", channel: 0 }
    });
    vi.mocked(checkIsPaidImpl).mockResolvedValue(true);
    vi.mocked(getLauncherNotificationsAsync).mockResolvedValue([]);
    vi.mocked(clearSessionAsync).mockResolvedValue();
    vi.mocked(revokeUserAccountAsync).mockResolvedValue({ status: 200, response: "ok" });
    vi.spyOn(notify, "info").mockResolvedValue();
    vi.spyOn(notify, "success").mockResolvedValue();
    vi.spyOn(notify, "error").mockResolvedValue();
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe("UserHome", () => {
    it("loads stored profile once and renders identity, sponsor badge, and channel details", async () => {
        const client = renderUserHome();

        await screen.findByText("main");
        expect(screen.getAllByText("steve").length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText("steve@example.com").length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText("stable")).toBeTruthy();
        expect(screen.getByText("sponsorBadgeText")).toBeTruthy();
        expect(getAccountEmailAsync).toHaveBeenCalledTimes(1);

        client.clear();
    });

    it("clears session, notifies, and navigates home on logout", async () => {
        const user = userEvent.setup();
        const client = renderUserHome();
        await screen.findByText("main");

        await user.click(screen.getByRole("button", { name: "logout" }));

        await waitFor(() => expect(clearSessionAsync).toHaveBeenCalledTimes(1));
        expect(notify.info).toHaveBeenCalledWith(expect.objectContaining({ title: "loggedOut" }));
        expect(mockNavigate).toHaveBeenCalledWith("/");

        client.clear();
    });

    it("revokes account, clears session, notifies success, and navigates in order without duplicate logout toast", async () => {
        const user = userEvent.setup();
        const callOrder: string[] = [];
        vi.mocked(revokeUserAccountAsync).mockImplementation(async () => {
            callOrder.push("revoke");
            return { status: 200, response: "ok" };
        });
        vi.mocked(clearSessionAsync).mockImplementation(async () => {
            callOrder.push("clearSession");
        });
        vi.spyOn(notify, "success").mockImplementation(async () => {
            callOrder.push("notifySuccess");
        });
        mockNavigate.mockImplementation(() => {
            callOrder.push("navigate");
        });

        const client = renderUserHome();
        await screen.findByText("main");

        await user.click(screen.getByRole("button", { name: "logoutAndDelete" }));
        const dialog = screen.getByRole("dialog", { name: "confirmDelete" });
        await user.click(within(dialog).getByRole("button", { name: "confirm" }));

        await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith("/"));
        expect(callOrder).toEqual(["revoke", "clearSession", "notifySuccess", "navigate"]);
        expect(notify.info).not.toHaveBeenCalled();

        client.clear();
    });

    it("notifies error and preserves session when revoking account fails", async () => {
        const user = userEvent.setup();
        vi.mocked(revokeUserAccountAsync).mockResolvedValue({ status: 500 });

        const client = renderUserHome();
        await screen.findByText("main");

        await user.click(screen.getByRole("button", { name: "logoutAndDelete" }));
        const dialog = screen.getByRole("dialog", { name: "confirmDelete" });
        await user.click(within(dialog).getByRole("button", { name: "confirm" }));

        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                expect.objectContaining({
                    title: "deleteAccountFailed",
                    content: "deleteAccountFailedDescription2"
                })
            )
        );
        expect(clearSessionAsync).not.toHaveBeenCalled();
        expect(mockNavigate).not.toHaveBeenCalled();

        client.clear();
    });
});
