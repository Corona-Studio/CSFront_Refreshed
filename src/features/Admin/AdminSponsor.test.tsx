/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { notify } from "@/components/marathon";
import AdminSponsor from "@/features/Admin/AdminSponsor";
import { getAuthTokenAsync } from "@/helpers/StorageHelper";
import {
    type UserSponsorInfo,
    getSponsorUsersAsync,
    querySponsorInfoAsync,
    setUserAsSponsorAsync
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
    getSponsorUsersAsync: vi.fn(),
    querySponsorInfoAsync: vi.fn(),
    setUserAsSponsorAsync: vi.fn()
}));

const sponsorRecord: UserSponsorInfo = {
    id: "sponsor-1",
    userName: "GenerousUser",
    email: "sponsor@example.com",
    isPaid: true,
    orderNumber: "20261001000123456789012",
    redeemTime: "2026-10-01T10:00:00Z"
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
    vi.mocked(getSponsorUsersAsync).mockResolvedValue({
        status: 200,
        response: {
            items: [sponsorRecord],
            page: 1,
            pageSize: 20,
            totalCount: 1,
            totalPages: 1
        }
    });
    vi.mocked(querySponsorInfoAsync).mockResolvedValue({ status: 200, response: sponsorRecord });
    vi.mocked(setUserAsSponsorAsync).mockResolvedValue({ status: 200, response: sponsorRecord });
    vi.spyOn(notify, "success").mockResolvedValue(undefined);
    vi.spyOn(notify, "error").mockResolvedValue(undefined);
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe("AdminSponsor", () => {
    it("queries sponsor info, copies order numbers, and handles set-sponsor mutations", async () => {
        const user = userEvent.setup();
        const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
        renderWithQueryClient(<AdminSponsor />);

        expect(await screen.findByText("GenerousUser")).toBeTruthy();

        // Copy order number from table row.
        await user.click(screen.getByTitle("copyOrderNumber"));
        await waitFor(() => {
            expect(writeText).toHaveBeenCalledWith("20261001000123456789012");
        });
        expect(notify.success).toHaveBeenCalledWith(
            expect.objectContaining({ title: "orderNumberCopied", content: "20261001000123456789012" })
        );

        // Query sponsor info.
        const inputs = screen.getAllByPlaceholderText("userNameOrEmail");
        await user.type(inputs[0], "sponsor@example.com");
        await user.click(screen.getByRole("button", { name: "query" }));

        await waitFor(() => {
            expect(querySponsorInfoAsync).toHaveBeenCalledWith("admin-token", "sponsor@example.com");
        });
        expect(await screen.findByText("queriedSponsorInfo")).toBeTruthy();
        expect(screen.getByText("isPaid")).toBeTruthy();

        // Set user as sponsor -> 400 already sponsor error.
        vi.mocked(setUserAsSponsorAsync).mockResolvedValueOnce({ status: 400, response: undefined });
        await user.type(inputs[1], "sponsor@example.com");
        await user.click(screen.getByRole("button", { name: "submit" }));

        await waitFor(() => {
            expect(setUserAsSponsorAsync).toHaveBeenCalledWith("admin-token", "sponsor@example.com");
        });
        expect(notify.error).toHaveBeenCalledWith(
            expect.objectContaining({ title: "setSponsorFailed", content: "userAlreadySponsor" })
        );
    });
});
