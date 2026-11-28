/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { notify } from "@/components/marathon";
import { getUserInitial } from "@/features/Admin/AdminUserAvatar";
import { parseAdminUserType } from "@/features/Admin/AdminUserDialogs";
import AdminUsers from "@/features/Admin/AdminUsers";
import { getAuthTokenAsync } from "@/helpers/StorageHelper";
import {
    type AdminUserInfo,
    AdminUserType,
    type PagedResult,
    getAdminUsersAsync,
    resetAdminUserAvatarAsync,
    setAdminUserLoginBanAsync,
    transferAdminUserRedemptionsAsync
} from "@/requests/AdminRequests";

vi.mock("react-i18next", async (importOriginal) => ({
    ...(await importOriginal<typeof import("react-i18next")>()),
    useTranslation: () => ({ t: (key: string) => key })
}));

vi.mock("@/helpers/StorageHelper", () => ({
    getAuthTokenAsync: vi.fn()
}));

vi.mock("@/requests/AdminRequests", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/requests/AdminRequests")>()),
    getAdminUsersAsync: vi.fn(),
    updateAdminUserTypeAsync: vi.fn(),
    resetAdminUserAvatarAsync: vi.fn(),
    setAdminUserLoginBanAsync: vi.fn(),
    transferAdminUserRedemptionsAsync: vi.fn()
}));

const sponsorUser: AdminUserInfo = {
    id: "user-11111111",
    userName: "SponsorAlice",
    email: "alice@example.com",
    userType: AdminUserType.User,
    isPaid: true,
    qqVerified: true,
    isLockedOut: false,
    isLoginBanned: false
};

const regularUser: AdminUserInfo = {
    id: "user-22222222",
    userName: "RegularBob",
    email: "bob@example.com",
    userType: AdminUserType.Reader,
    isPaid: false,
    qqVerified: false,
    isLockedOut: true,
    isLoginBanned: false
};

function createUsersPage(items: AdminUserInfo[], page = 1, totalCount = items.length): PagedResult<AdminUserInfo> {
    return {
        items,
        page,
        pageSize: 20,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / 20))
    };
}

function renderWithQueryClient(ui: ReactNode) {
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false }
        }
    });
    return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
    vi.mocked(getAuthTokenAsync).mockResolvedValue("admin-token");
    vi.mocked(getAdminUsersAsync).mockResolvedValue({
        status: 200,
        response: createUsersPage([sponsorUser, regularUser], 1, 25)
    });
    vi.mocked(resetAdminUserAvatarAsync).mockResolvedValue({ status: 204, response: "" });
    vi.mocked(setAdminUserLoginBanAsync).mockResolvedValue({
        status: 200,
        response: { ...sponsorUser, isLoginBanned: true }
    });
    vi.mocked(transferAdminUserRedemptionsAsync).mockResolvedValue({
        status: 200,
        response: { source: sponsorUser, target: regularUser, transferredCount: 1 }
    });
    vi.spyOn(notify, "success").mockResolvedValue(undefined);
    vi.spyOn(notify, "error").mockResolvedValue(undefined);
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe("AdminUsers helpers", () => {
    it("parses valid AdminUserType values safely and rejects unknown values", () => {
        expect(parseAdminUserType(AdminUserType.User)).toBe(AdminUserType.User);
        expect(parseAdminUserType(String(AdminUserType.Admin))).toBe(AdminUserType.Admin);
        expect(parseAdminUserType(999)).toBeUndefined();
        expect(parseAdminUserType("invalid")).toBeUndefined();
    });

    it("derives fallback initials from username or email", () => {
        expect(getUserInitial({ userName: "alice", email: null })).toBe("A");
        expect(getUserInitial({ userName: "   ", email: "bob@example.com" })).toBe("B");
        expect(getUserInitial({ userName: "", email: null })).toBe("?");
    });
});

describe("AdminUsers", () => {
    it("loads paginated users, debounces search, and resets pagination to page 1", async () => {
        const user = userEvent.setup();
        renderWithQueryClient(<AdminUsers />);

        expect(await screen.findByText("SponsorAlice")).toBeTruthy();
        expect(screen.getByText("RegularBob")).toBeTruthy();

        // Advance to page 2.
        await user.click(screen.getByRole("button", { name: /^(nextPage|下一页)$/ }));
        await waitFor(() => {
            expect(getAdminUsersAsync).toHaveBeenCalledWith("admin-token", "", 2, 20, expect.anything());
        });

        // Search resets page back to 1 after debounce.
        const searchInput = screen.getByPlaceholderText("searchUsers");
        await user.type(searchInput, "alice");
        await waitFor(
            () => {
                expect(getAdminUsersAsync).toHaveBeenCalledWith("admin-token", "alice", 1, 20, expect.anything());
            },
            { timeout: 1500 }
        );
    });

    it("copies a user ID to the clipboard and notifies on success", async () => {
        const user = userEvent.setup();
        const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
        renderWithQueryClient(<AdminUsers />);

        await screen.findByText("SponsorAlice");
        await user.click(screen.getByRole("button", { name: "copyUserId: user-11111111" }));

        await waitFor(() => {
            expect(writeText).toHaveBeenCalledWith("user-11111111");
        });
        expect(notify.success).toHaveBeenCalledWith(
            expect.objectContaining({ title: "userIdCopied", content: "user-11111111" })
        );
    });

    it("bans a user via confirmation dialog and surfaces 409 protection errors", async () => {
        const user = userEvent.setup();
        renderWithQueryClient(<AdminUsers />);

        await screen.findByText("SponsorAlice");

        // Trigger login ban on SponsorAlice.
        await user.click(screen.getAllByRole("button", { name: "banUserLogin" })[0]);
        const dialog = await screen.findByRole("dialog");
        await user.click(within(dialog).getByRole("button", { name: /^(confirm|确认)$/ }));

        await waitFor(() => {
            expect(setAdminUserLoginBanAsync).toHaveBeenCalledWith("admin-token", "user-11111111", true);
        });
        expect(notify.success).toHaveBeenCalledWith(expect.objectContaining({ title: "userOperationSucceeded" }));

        // 409 protected admin error.
        vi.mocked(setAdminUserLoginBanAsync).mockResolvedValueOnce({ status: 409, response: undefined });
        await user.click(screen.getAllByRole("button", { name: "banUserLogin" })[0]);
        const protectedDialog = await screen.findByRole("dialog");
        await user.click(within(protectedDialog).getByRole("button", { name: /^(confirm|确认)$/ }));

        await waitFor(() => {
            expect(notify.error).toHaveBeenCalledWith(
                expect.objectContaining({ title: "userOperationFailed", content: "userBanProtected" })
            );
        });
    });

    it("executes the two-step redemption transfer flow", async () => {
        const user = userEvent.setup();
        renderWithQueryClient(<AdminUsers />);

        await screen.findByText("SponsorAlice");

        await user.click(screen.getByRole("button", { name: "transferRedemptions" }));
        const dialog = await screen.findByRole("dialog");
        await user.type(within(dialog).getByLabelText("transferTargetUserId"), "user-22222222");

        // Step 1: look up and verify target account.
        vi.mocked(getAdminUsersAsync).mockResolvedValueOnce({
            status: 200,
            response: createUsersPage([regularUser], 1, 1)
        });
        await user.click(within(dialog).getByRole("button", { name: /^(confirm|确认)$/ }));
        expect(await within(dialog).findByText("confirmTransferRedemptions")).toBeTruthy();

        // Step 2: execute transfer.
        await user.click(within(dialog).getByRole("button", { name: /^(confirm|确认)$/ }));
        await waitFor(() => {
            expect(transferAdminUserRedemptionsAsync).toHaveBeenCalledWith(
                "admin-token",
                "user-11111111",
                "user-22222222"
            );
        });
        expect(notify.success).toHaveBeenCalledWith(expect.objectContaining({ title: "userOperationSucceeded" }));
    });
});
