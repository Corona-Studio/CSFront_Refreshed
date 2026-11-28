/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { notify } from "@/components/marathon";
import AdminNotifications from "@/features/Admin/AdminNotifications";
import { getAuthTokenAsync } from "@/helpers/StorageHelper";
import {
    type AdminNotificationInfo,
    createAdminNotificationAsync,
    deleteAdminNotificationAsync,
    getAdminNotificationsAsync,
    updateAdminNotificationAsync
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
    getAdminNotificationsAsync: vi.fn(),
    createAdminNotificationAsync: vi.fn(),
    updateAdminNotificationAsync: vi.fn(),
    deleteAdminNotificationAsync: vi.fn()
}));

const notificationItem: AdminNotificationInfo = {
    id: "notif-1",
    title: "Maintenance Notice",
    content: "Scheduled upgrade at 02:00 UTC.",
    author: "Ops Team",
    publishDate: "2026-10-04T08:00:00Z"
};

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
    vi.mocked(getAdminNotificationsAsync).mockResolvedValue({
        status: 200,
        response: {
            items: [notificationItem],
            page: 1,
            pageSize: 20,
            totalCount: 1,
            totalPages: 1
        }
    });
    vi.mocked(createAdminNotificationAsync).mockResolvedValue({
        status: 200,
        response: { ...notificationItem, id: "notif-2", title: "Release 2.0" }
    });
    vi.mocked(updateAdminNotificationAsync).mockResolvedValue({
        status: 200,
        response: { ...notificationItem, title: "Updated Notice" }
    });
    vi.mocked(deleteAdminNotificationAsync).mockResolvedValue({ status: 204, response: "" });
    vi.spyOn(notify, "success").mockResolvedValue(undefined);
    vi.spyOn(notify, "error").mockResolvedValue(undefined);
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe("AdminNotifications", () => {
    it("creates, edits, and deletes notifications via React Query mutations", async () => {
        const user = userEvent.setup();
        renderWithQueryClient(<AdminNotifications />);

        expect(await screen.findByText("Maintenance Notice")).toBeTruthy();

        // Create dialog validates required fields before calling API.
        await user.click(screen.getByRole("button", { name: "createNotification" }));
        const createDialog = await screen.findByRole("dialog");
        await user.click(within(createDialog).getByRole("button", { name: /^(confirm|确认)$/ }));
        expect(within(createDialog).getAllByText("fieldRequired")).toHaveLength(3);
        expect(createAdminNotificationAsync).not.toHaveBeenCalled();

        await user.type(within(createDialog).getByLabelText("notificationTitle"), "Release 2.0");
        await user.type(within(createDialog).getByLabelText("notificationAuthor"), "Release Bot");
        await user.type(within(createDialog).getByLabelText("notificationContent"), "LauncherX 2.0 is live.");
        await user.click(within(createDialog).getByRole("button", { name: /^(confirm|确认)$/ }));

        await waitFor(() => {
            expect(createAdminNotificationAsync).toHaveBeenCalledWith("admin-token", {
                title: "Release 2.0",
                author: "Release Bot",
                content: "LauncherX 2.0 is live."
            });
        });
        expect(notify.success).toHaveBeenCalledWith(
            expect.objectContaining({ title: "notificationSaveSucceeded", content: "notificationCreatedDescription" })
        );

        // Edit existing notification.
        await user.click(screen.getByRole("button", { name: "edit" }));
        const editDialog = await screen.findByRole("dialog");
        const titleInput = within(editDialog).getByLabelText("notificationTitle");
        await user.clear(titleInput);
        await user.type(titleInput, "Updated Notice");
        await user.click(within(editDialog).getByRole("button", { name: /^(confirm|确认)$/ }));

        await waitFor(() => {
            expect(updateAdminNotificationAsync).toHaveBeenCalledWith("admin-token", "notif-1", {
                title: "Updated Notice",
                author: "Ops Team",
                content: "Scheduled upgrade at 02:00 UTC."
            });
        });

        // Delete notification.
        await user.click(screen.getByRole("button", { name: "delete" }));
        const deleteDialog = await screen.findByRole("dialog");
        await user.click(within(deleteDialog).getByRole("button", { name: /^(confirm|确认)$/ }));

        await waitFor(() => {
            expect(deleteAdminNotificationAsync).toHaveBeenCalledWith("admin-token", "notif-1");
        });
        expect(notify.success).toHaveBeenCalledWith(expect.objectContaining({ title: "notificationDeleteSucceeded" }));
    });
});
