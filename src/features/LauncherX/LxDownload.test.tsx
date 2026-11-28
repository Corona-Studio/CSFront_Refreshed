/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getBuildDownloadUrl } from "@/helpers/BuildHelper";
import { detectPlatform, detectPlatformAsync, saveDetectedPlatform } from "@/helpers/PlatformHelper";
import { useNavigate } from "@/lib/navigation";
import { type LauncherRawBuildModel, getAllStableBuildsAsync } from "@/requests/LxBuildRequests";

import LxDownload from "./LxDownload";

vi.mock("react-i18next", async (importOriginal) => ({
    ...(await importOriginal<typeof import("react-i18next")>()),
    useTranslation: () => ({ t: (key: string) => key })
}));
vi.mock("@/helpers/PlatformHelper", () => ({
    detectPlatform: vi.fn(),
    detectPlatformAsync: vi.fn(),
    saveDetectedPlatform: vi.fn()
}));
vi.mock("@/lib/navigation", () => ({ useNavigate: vi.fn() }));
vi.mock("@/requests/LxBuildRequests", () => ({ getAllStableBuildsAsync: vi.fn() }));

const mockNavigate = vi.fn();

const sampleBuilds: LauncherRawBuildModel[] = [
    {
        id: "build-win-x64",
        branch: "main",
        channel: 0,
        releaseDate: "2026-10-01T12:00:00Z",
        releaseNote: "",
        fileHash: "h1",
        isPublished: true,
        framework: "net10.0-windows",
        runtime: "win-x64"
    },
    {
        id: "build-mac-arm64",
        branch: "main",
        channel: 0,
        releaseDate: "2026-10-01T12:00:00Z",
        releaseNote: "",
        fileHash: "h2",
        isPublished: true,
        framework: "net10.0-osx",
        runtime: "osx-arm64"
    },
    {
        id: "build-legacy-net8",
        branch: "legacy",
        channel: 0,
        releaseDate: "2025-01-01T00:00:00Z",
        releaseNote: "",
        fileHash: "h3",
        isPublished: true,
        framework: "net8.0-linux",
        runtime: "linux-x64"
    }
];

function renderDownload() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
        <QueryClientProvider client={client}>
            <LxDownload />
        </QueryClientProvider>
    );
    return client;
}

beforeEach(() => {
    vi.stubGlobal(
        "ResizeObserver",
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        }
    );
    vi.mocked(useNavigate).mockReturnValue(mockNavigate);
    vi.mocked(detectPlatform).mockReturnValue({ os: "macOS", arch: "Apple" });
    vi.mocked(detectPlatformAsync).mockResolvedValue({ os: "macOS", arch: "Apple" });
    vi.mocked(getAllStableBuildsAsync).mockResolvedValue(sampleBuilds);
    vi.spyOn(window, "open").mockReturnValue(null);
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

describe("LxDownload", () => {
    it("recommends exact platform build, constructs download URL via BuildHelper, and opens download on click", async () => {
        const user = userEvent.setup();
        const client = renderDownload();

        const recommendedButton = await screen.findByRole("button", { name: /download \/ macOS Apple/ });
        expect(screen.queryByRole("button", { name: /Linux X64/ })).toBeNull();

        await user.click(recommendedButton);

        expect(saveDetectedPlatform).toHaveBeenCalledWith({ os: "macOS", arch: "Apple" });
        expect(mockNavigate).toHaveBeenCalledWith("/lx/download/thanks");
        expect(window.open).toHaveBeenCalledWith(getBuildDownloadUrl(sampleBuilds[1]), "_blank", "noopener,noreferrer");

        client.clear();
    });

    it("falls back to Windows X64 when Windows Arm64 build is unavailable", async () => {
        vi.mocked(detectPlatformAsync).mockResolvedValue({ os: "Windows", arch: "Arm64" });
        const client = renderDownload();

        const fallbackButton = await screen.findByRole("button", { name: /download \/ Windows X64/ });
        expect(fallbackButton.hasAttribute("disabled")).toBe(false);

        client.clear();
    });

    it("disables recommendation button when no matching build exists for detected platform", async () => {
        vi.mocked(detectPlatformAsync).mockResolvedValue({ os: "Linux", arch: "X64" });
        const client = renderDownload();

        const button = await screen.findByRole("button", { name: "noRecommendedBuild" });
        expect(button.hasAttribute("disabled")).toBe(true);

        client.clear();
    });

    it("shows error state when builds fail to load and recovers on retry", async () => {
        const user = userEvent.setup();
        vi.mocked(getAllStableBuildsAsync).mockResolvedValueOnce(undefined).mockResolvedValueOnce(sampleBuilds);

        const client = renderDownload();

        await screen.findByRole("alert");
        expect(screen.getByText("failedToLoadBuildsDescription")).toBeTruthy();

        await user.click(screen.getByRole("button", { name: "retry" }));

        await waitFor(() => expect(getAllStableBuildsAsync).toHaveBeenCalledTimes(2));
        await screen.findByRole("button", { name: /download \/ macOS Apple/ });

        client.clear();
    });
});
