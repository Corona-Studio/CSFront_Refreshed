/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { notify } from "@/components/marathon";
import AdminBuilds from "@/features/Admin/AdminBuilds";
import { getAuthTokenAsync } from "@/helpers/StorageHelper";
import {
    type AdminBuildInfo,
    downloadAdminBuildAsync,
    getAdminBuildsAsync,
    refreshBuildCacheAsync,
    setBuildPublishedAsync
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
    getAdminBuildsAsync: vi.fn(),
    setBuildPublishedAsync: vi.fn(),
    refreshBuildCacheAsync: vi.fn(),
    downloadAdminBuildAsync: vi.fn()
}));

const builds: AdminBuildInfo[] = [
    {
        id: "build-win-1",
        branch: "stable-main",
        channel: 0,
        releaseDate: "2026-10-01T12:00:00Z",
        releaseNote: "Windows release",
        fileHash: "abc123",
        isPublished: false,
        framework: "net9.0",
        runtime: "win-x64"
    },
    {
        id: "build-mac-2",
        branch: "preview-arm",
        channel: 1,
        releaseDate: "2026-10-02T12:00:00Z",
        releaseNote: "macOS preview",
        fileHash: "def456",
        isPublished: true,
        framework: "net9.0",
        runtime: "osx-arm64"
    }
];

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
    vi.mocked(getAdminBuildsAsync).mockResolvedValue({ status: 200, response: builds });
    vi.mocked(setBuildPublishedAsync).mockResolvedValue({
        status: 200,
        response: { ...builds[0], isPublished: true }
    });
    vi.mocked(refreshBuildCacheAsync).mockResolvedValue({ status: 200, response: { buildCount: 2 } });
    vi.mocked(downloadAdminBuildAsync).mockResolvedValue({ status: 404, response: undefined });
    vi.spyOn(notify, "success").mockResolvedValue(undefined);
    vi.spyOn(notify, "error").mockResolvedValue(undefined);
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe("AdminBuilds", () => {
    it("filters builds locally and toggles publication state via mutation", async () => {
        const user = userEvent.setup();
        renderWithQueryClient(<AdminBuilds />);

        expect(await screen.findByText("stable-main")).toBeTruthy();
        expect(screen.getByText("preview-arm")).toBeTruthy();

        await user.type(screen.getByPlaceholderText("searchBuilds"), "win-x64");
        expect(screen.getByText("stable-main")).toBeTruthy();
        expect(screen.queryByText("preview-arm")).toBeNull();

        const toggle = screen.getByRole("switch", { name: "pushToUsers" });
        expect(toggle.getAttribute("aria-checked")).toBe("false");
        await user.click(toggle);

        await waitFor(() => {
            expect(setBuildPublishedAsync).toHaveBeenCalledWith("admin-token", builds[0], true);
        });
        await waitFor(() => {
            expect(screen.getByRole("switch", { name: "pushToUsers" }).getAttribute("aria-checked")).toBe("true");
        });
        expect(notify.success).toHaveBeenCalledWith(
            expect.objectContaining({ title: "buildUpdateSucceeded", content: "buildEnabledDescription" })
        );
    });

    it("refreshes the build cache and surfaces 404 download errors", async () => {
        const user = userEvent.setup();
        renderWithQueryClient(<AdminBuilds />);

        await screen.findByText("stable-main");

        await user.click(screen.getByRole("button", { name: "refreshBuildCacheNow" }));
        await waitFor(() => {
            expect(refreshBuildCacheAsync).toHaveBeenCalledWith("admin-token");
        });
        expect(notify.success).toHaveBeenCalledWith(expect.objectContaining({ title: "buildCacheRefreshSucceeded" }));

        await user.click(screen.getAllByRole("button", { name: "download" })[0]);
        await waitFor(() => {
            expect(downloadAdminBuildAsync).toHaveBeenCalledWith("admin-token", "build-win-1");
        });
        expect(notify.error).toHaveBeenCalledWith(
            expect.objectContaining({ title: "buildDownloadFailed", content: "buildDownloadNotFound" })
        );
    });
});
